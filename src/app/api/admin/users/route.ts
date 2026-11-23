/**
 * GET /api/admin/users — list/search users
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner','admin','global_mod','support'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const q = req.nextUrl.searchParams.get('q')?.trim()
  const status = req.nextUrl.searchParams.get('status')
  const role = req.nextUrl.searchParams.get('role')
  const take = Math.min(100, Number(req.nextUrl.searchParams.get('limit') ?? 50))
  const where: any = {}
  if (q) {
    where.OR = [
      { nickname: { contains: q } },
      { normalizedNick: { contains: q.toLowerCase() } },
      { id: q },
      { email: { contains: q } },
    ]
  }
  if (status) where.status = status
  if (role) where.role = role
  const users = await db.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true, nickname: true, accountType: true, role: true, status: true,
      statusReason: true, statusUntil: true, membershipTier: true, email: true,
      createdAt: true, lastSeenAt: true, ageConfirmed: true,
      _count: { select: { messages: true, sessions: true } },
    },
  })
  return NextResponse.json({ users })
}
