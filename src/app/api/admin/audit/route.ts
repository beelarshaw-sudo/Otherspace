/**
 * GET /api/admin/audit — recent audit logs
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner','admin'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const take = Math.min(200, Number(req.nextUrl.searchParams.get('limit') ?? 100))
  const action = req.nextUrl.searchParams.get('action')
  const where: any = {}
  if (action) where.action = { contains: action }
  const logs = await db.adminAuditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take,
    include: { admin: { select: { id: true, nickname: true } } },
  })
  return NextResponse.json({ logs })
}
