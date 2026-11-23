/**
 * GET /api/admin/messages — search all messages across all rooms
 *
 * Query params:
 *   q       — full-text search on content
 *   roomId  — filter by room
 *   senderId — filter by sender
 *   sender  — filter by sender nickname (substring)
 *   type    — text | system | all (default all)
 *   deleted — include deleted messages (default: false)
 *   limit   — page size (default 50, max 200)
 *   cursor  — pagination cursor (message id)
 *
 * Returns newest-first paginated messages with sender + room context.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner', 'admin', 'global_mod', 'support'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim()
  const roomId = sp.get('roomId')
  const senderId = sp.get('senderId')
  const senderNick = sp.get('sender')?.trim()
  const type = sp.get('type') ?? 'all'
  const includeDeleted = sp.get('deleted') === 'true'
  const limit = Math.min(200, Math.max(1, Number(sp.get('limit') ?? 50)))
  const cursor = sp.get('cursor') ?? undefined

  const where: any = {}
  if (q) where.content = { contains: q }
  if (roomId) where.roomId = roomId
  if (senderId) where.senderId = senderId
  if (type !== 'all') where.type = type
  if (!includeDeleted) where.deletedAt = null

  // Sender nickname filter requires a join — fetch matching user IDs first
  if (senderNick) {
    const users = await db.user.findMany({
      where: { nickname: { contains: senderNick } },
      select: { id: true },
      take: 100,
    })
    if (users.length === 0) {
      return NextResponse.json({ messages: [], nextCursor: null })
    }
    where.senderId = { in: users.map((u) => u.id) }
  }

  const messages = await db.message.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      sender: {
        select: {
          id: true,
          nickname: true,
          avatarUrl: true,
          role: true,
          membershipTier: true,
          status: true,
        },
      },
      room: {
        select: { id: true, name: true, slug: true, category: true },
      },
    },
  })

  const hasMore = messages.length > limit
  const items = hasMore ? messages.slice(0, limit) : messages

  return NextResponse.json({
    messages: items.map((m) => ({
      id: m.id,
      content: m.content,
      type: m.type,
      roomId: m.roomId,
      roomName: m.room?.name ?? null,
      roomSlug: m.room?.slug ?? null,
      roomCategory: m.room?.category ?? null,
      senderId: m.senderId,
      senderNickname: m.sender.nickname,
      senderRole: m.sender.role,
      senderStatus: m.sender.status,
      senderMembershipTier: m.sender.membershipTier,
      senderAvatarUrl: m.sender.avatarUrl,
      replyToId: m.replyToId,
      editedAt: m.editedAt,
      deletedAt: m.deletedAt,
      deletedBy: m.deletedBy,
      createdAt: m.createdAt,
    })),
    nextCursor: hasMore ? items[items.length - 1]?.id : null,
    count: items.length,
  })
}
