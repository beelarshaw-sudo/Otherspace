/**
 * POST /api/auth/login
 * Login for registered accounts (nickname + password).
 * Body: { nickname, password }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { normalizeNickname, createGuestSession, setSessionCookie } from '@/lib/auth'
import crypto from 'crypto'

export async function POST(req: NextRequest) {
  let body: any
  try { body = await req.json() } catch { body = {} }
  const nickname = String(body.nickname ?? '').trim()
  const password = String(body.password ?? '')
  if (!nickname || !password) {
    return NextResponse.json({ error: 'Nickname and password are required' }, { status: 400 })
  }
  const normalized = normalizeNickname(nickname)
  const user = await db.user.findUnique({ where: { normalizedNick: normalized } })
  if (!user || !user.passwordHash) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }
  if (user.status === 'banned' || user.status === 'deleted') {
    return NextResponse.json({ error: 'Account is not available' }, { status: 403 })
  }
  // Verify password
  const [salt, storedHash] = user.passwordHash.split(':')
  if (!salt || !storedHash) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }
  const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex')
  if (computedHash !== storedHash) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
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
