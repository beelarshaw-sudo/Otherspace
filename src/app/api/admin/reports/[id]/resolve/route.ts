import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

/** POST /api/admin/reports/[id]/resolve — body: { status: 'resolved'|'dismissed', resolution?: string } */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner','admin','global_mod','support'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { id } = await params
  let body: any
  try { body = await req.json() } catch { body = {} }
  const status = body.status === 'dismissed' ? 'dismissed' : 'resolved'
  const resolution = body.resolution ? String(body.resolution).slice(0, 500) : null
  const report = await db.report.update({
    where: { id },
    data: { status, resolution, resolvedAt: new Date(), assignedTo: admin.id },
  })
  await db.moderationAction.create({
    data: {
      moderatorId: admin.id,
      reportId: id,
      targetType: 'report',
      targetId: id,
      action: `report.${status}`,
      reason: resolution,
    },
  })
  await db.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action: `report.${status}`,
      targetType: 'report',
      targetId: id,
      metadata: JSON.stringify({ resolution }),
    },
  })
  return NextResponse.json({ report })
}
