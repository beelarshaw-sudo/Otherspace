/**
 * GET /api/admin/rooms — list all rooms (admin)
 * POST /api/admin/rooms — create a new official room
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner','admin','global_mod'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const rooms = await db.room.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      owner: { select: { id: true, nickname: true } },
      _count: { select: { members: true, messages: true } },
    },
  })
  return NextResponse.json({ rooms })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner','admin'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  let body: any
  try { body = await req.json() } catch { body = {} }
  const name = String(body.name ?? '').trim()
  const description = body.description ? String(body.description).slice(0, 240) : null
  const category = String(body.category ?? 'general')
  const slug = name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!name || name.length < 3) return NextResponse.json({ error: 'Invalid name' }, { status: 400 })
  const room = await db.room.create({
    data: {
      slug: slug || `room-${Date.now()}`,
      name,
      description,
      category,
      visibility: 'public',
      ownerId: admin.id,
      isOfficial: true,
      welcomeMessage: body.welcomeMessage ? String(body.welcomeMessage).slice(0, 500) : null,
    },
  })
  await db.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action: 'room.create',
      targetType: 'room',
      targetId: room.id,
      metadata: JSON.stringify({ name, category }),
    },
  })
  return NextResponse.json({ room })
}
