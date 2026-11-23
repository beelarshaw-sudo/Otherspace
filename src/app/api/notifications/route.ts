/**
 * GET /api/notifications — list notifications
 * POST /api/notifications/read — mark as read { id } or { all: true }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const notifications = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  const unreadCount = await db.notification.count({
    where: { userId: user.id, readAt: null },
  })
  return NextResponse.json({
    notifications,
    unreadCount,
  })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { body = {} }
  if (body.all) {
    await db.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    })
  } else if (body.id) {
    await db.notification.updateMany({
      where: { id: String(body.id), userId: user.id },
      data: { readAt: new Date() },
    })
  }
  return NextResponse.json({ ok: true })
}
