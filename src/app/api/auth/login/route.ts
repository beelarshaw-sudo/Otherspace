/**
 * POST /api/auth/login
 * Login for registered accounts (nickname + password).
 *
 * SECURITY:
 * - Rate limited per IP and per nickname (brute-force protection).
 * - Constant-time response: always runs pbkdf2Sync regardless of user existence
 *   to prevent user-enumeration via timing.
 * - Uses crypto.timingSafeEqual for hash comparison.
 * - Sets HTTP-only, Secure (prod), SameSite=lax session cookie.
 *
 * Body: { nickname, password }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { normalizeNickname, createGuestSession, setSessionCookie } from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'
import crypto from 'crypto'

// Precomputed dummy hash + salt used when the user does not exist.
// This ensures the response time is roughly the same whether or not the user exists.
const DUMMY_SALT = crypto.randomBytes(16).toString('hex')
const DUMMY_HASH = crypto.pbkdf2Sync('nonexistent-password', DUMMY_SALT, 100000, 64, 'sha512').toString('hex')

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'

  // Rate limit: per IP and (after parsing) per nickname.
  if (!rateLimiter.hit(`login:ip:${ip}`, LIMITS.GUEST_ENTER, 60_000)) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a minute.' },
      { status: 429 },
    )
  }

  let body: any
  try { body = await req.json() } catch { body = {} }
  const nickname = String(body.nickname ?? '').trim()
  const password = String(body.password ?? '')
  if (!nickname || !password) {
    return NextResponse.json({ error: 'Nickname and password are required' }, { status: 400 })
  }

  // Per-nickname rate limit (stricter)
  const normalized = normalizeNickname(nickname)
  if (!rateLimiter.hit(`login:nick:${normalized}`, 5, 60_000)) {
    return NextResponse.json(
      { error: 'Too many attempts for this account. Please wait a minute.' },
      { status: 429 },
    )
  }

  const user = await db.user.findUnique({ where: { normalizedNick: normalized } })

  // SECURITY: Always run the hash computation to prevent timing-based user enumeration.
  const storedHash = user?.passwordHash ?? `${DUMMY_SALT}:${DUMMY_HASH}`
  const [salt, expectedHash] = storedHash.split(':')
  const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex')

  // Constant-time comparison
  const expected = Buffer.from(expectedHash, 'hex')
  const computed = Buffer.from(computedHash, 'hex')
  const isValid =
    expected.length === computed.length &&
    crypto.timingSafeEqual(expected, computed) &&
    !!user &&
    !!user.passwordHash

  if (!user || !user.passwordHash || !isValid) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }

  if (user.status === 'banned' || user.status === 'deleted') {
    return NextResponse.json({ error: 'Account is not available' }, { status: 403 })
  }

  const token = await createGuestSession(user.id, req)
  await setSessionCookie(token)
  return NextResponse.json({
    user: {
      id: user.id,
      nickname: user.nickname,
      accountType: user.accountType,
      role: user.role,
      membershipTier: user.membershipTier,
      locale: user.locale,
    },
    redirectTo: '#/admin',
  })
}
