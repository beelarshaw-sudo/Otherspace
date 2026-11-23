/**
 * GET /api/nickname/check?nick=...
 * Returns availability for a candidate nickname.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { validateNickname, normalizeNickname, RESERVED_NICKNAMES } from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (!rateLimiter.hit(`nick:${ip}`, LIMITS.NICKNAME_CHECK, 60_000)) {
    return NextResponse.json({ error: 'Too many checks. Slow down.' }, { status: 429 })
  }
  const nick = req.nextUrl.searchParams.get('nick') ?? ''
  const valid = validateNickname(nick)
  if (!valid.ok) {
    return NextResponse.json({ available: false, reason: valid.error })
  }
  const normalized = normalizeNickname(nick)
  if (RESERVED_NICKNAMES.has(normalized)) {
    return NextResponse.json({ available: false, reason: 'Reserved by the system' })
  }
  const existing = await db.user.findUnique({ where: { normalizedNick: normalized } })
  if (existing) {
    return NextResponse.json({ available: false, reason: 'Already taken' })
  }
  return NextResponse.json({ available: true })
}
