/**
 * GET /api/admin/reports — list reports
 * POST /api/admin/reports/[id]/resolve — resolve a report
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner','admin','global_mod','support','room_mod'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const status = req.nextUrl.searchParams.get('status') ?? 'pending'
  const take = Math.min(100, Number(req.nextUrl.searchParams.get('limit') ?? 50))
  const reports = await db.report.findMany({
    where: status === 'all' ? {} : { status },
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      reporter: { select: { id: true, nickname: true } },
      subjectUser: { select: { id: true, nickname: true } },
      actions: { include: { moderator: { select: { id: true, nickname: true } } }, orderBy: { createdAt: 'desc' } },
    },
  })
  return NextResponse.json({ reports })
}
