/**
 * POST /api/auth/enter
 * Guest entry: choose nickname + create session.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  validateNickname, normalizeNickname, generateRandomNickname,
  createGuestSession, setSessionCookie, RESERVED_NICKNAMES,
} from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (!rateLimiter.hit(`enter:${ip}`, LIMITS.GUEST_ENTER, 60_000)) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 })
  }
  let body: any
  try { body = await req.json() } catch { body = {} }
  const ageConfirmed = body.ageConfirmed === true
  if (!ageConfirmed) {
    return NextResponse.json({ error: 'You must confirm you are 18 or older to enter.' }, { status: 400 })
  }
  let nickname = ''
  if (body.random === true) {
    for (let i = 0; i < 12; i++) {
      const cand = generateRandomNickname()
      const norm = normalizeNickname(cand)
      // Validate BEFORE checking DB to avoid accepting a name that fails validation
      const v = validateNickname(cand)
      if (!v.ok) continue
      const exists = await db.user.findUnique({ where: { normalizedNick: norm } })
      if (!exists && !RESERVED_NICKNAMES.has(norm)) {
        nickname = cand
        break
      }
    }
    if (!nickname) return NextResponse.json({ error: 'Could not generate a nickname. Please try entering one manually.' }, { status: 500 })
  } else {
    nickname = String(body.nickname ?? '').trim()
  }
  const valid = validateNickname(nickname)
  if (!valid.ok) {
    return NextResponse.json({ error: valid.error }, { status: 400 })
  }
  const normalized = normalizeNickname(nickname)
  try {
    const user = await db.user.create({
      data: {
        nickname,
        normalizedNick: normalized,
        accountType: 'guest',
        role: 'user',
        status: 'active',
        ageConfirmed: true,
        membershipTier: 'free',
        locale: 'en',
      },
    })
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
      redirectTo: '#/chat',
    })
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'This nickname is already taken.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Could not create session.' }, { status: 500 })
  }
}
