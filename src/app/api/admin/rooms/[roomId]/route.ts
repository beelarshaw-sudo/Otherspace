/**
 * PATCH /api/admin/rooms/[roomId] — edit room (name, description, category, status, visibility)
 * DELETE /api/admin/rooms/[roomId] — archive a room (sets status=archived, does not delete data)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner', 'admin'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { roomId } = await params
  let body: any = {}
  try { body = await req.json() } catch {}

  const data: any = {}
  if (typeof body.name === 'string' && body.name.trim().length >= 3) {
    data.name = body.name.trim().slice(0, 40)
  }
  if (typeof body.description === 'string') {
    data.description = body.description.slice(0, 240) || null
  }
  if (typeof body.category === 'string') {
    data.category = body.category.slice(0, 40)
  }
  if (['public', 'private'].includes(body.visibility)) {
    data.visibility = body.visibility
  }
  if (['active', 'archived', 'locked'].includes(body.status)) {
    data.status = body.status
  }
  if (typeof body.welcomeMessage === 'string') {
    data.welcomeMessage = body.welcomeMessage.slice(0, 500) || null
  }
  if (typeof body.isOfficial === 'boolean') {
    data.isOfficial = body.isOfficial
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  const room = await db.room.update({ where: { id: roomId }, data })
  await db.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action: 'room.update',
      targetType: 'room',
      targetId: roomId,
      metadata: JSON.stringify(data),
    },
  })
  return NextResponse.json({ room })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner', 'admin'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { roomId } = await params
  // Archive instead of hard-delete to preserve audit trail
  const room = await db.room.update({
    where: { id: roomId },
    data: { status: 'archived' },
  })
  await db.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action: 'room.archive',
      targetType: 'room',
      targetId: roomId,
      metadata: JSON.stringify({ name: room.name }),
    },
  })
  return NextResponse.json({ ok: true })
}
