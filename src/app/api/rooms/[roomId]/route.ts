/**
 * GET /api/rooms/[roomId] — room details with paginated message history
 *
 * SECURITY: Requires authentication. For private rooms, verifies the caller
 * is an active member. Returns 404 (not 403) for non-members to avoid
 * existence disclosure.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session

  const { roomId } = await params
  const cursor = req.nextUrl.searchParams.get('cursor')
  const limit = Math.min(50, Number(req.nextUrl.searchParams.get('limit') ?? 30))
  const room = await db.room.findUnique({
    where: { id: roomId },
    include: {
      members: { include: { user: { select: { id: true, nickname: true, avatarUrl: true, role: true, membershipTier: true } } } },
      moderators: { include: { user: { select: { id: true, nickname: true } } } },
      announcements: { where: { active: true }, take: 3, orderBy: { createdAt: 'desc' } },
      _count: { select: { members: true } },
    },
  })
  if (!room || room.status !== 'active') {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 })
  }
  // SECURITY: Private rooms require membership verification (IDOR fix).
  if (room.visibility === 'private') {
    const membership = await db.roomMember.findUnique({
      where: { roomId_userId: { roomId: room.id, userId: user.id } },
    })
    const isStaff = ['owner', 'admin', 'global_mod'].includes(user.role)
    if (!membership && !isStaff) {
      // Return 404 to avoid disclosing the room's existence
      return NextResponse.json({ error: 'Room not found' }, { status: 404 })
    }
  }
  // Paginated messages
  const messages = await db.message.findMany({
    where: { roomId: room.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      sender: { select: { id: true, nickname: true, avatarUrl: true, role: true, membershipTier: true } },
      reactions: true,
    },
  })
  const hasMore = messages.length > limit
  const items = (hasMore ? messages.slice(0, limit) : messages).reverse()
  return NextResponse.json({
    room: {
      id: room.id,
      slug: room.slug,
      name: room.name,
      description: room.description,
      category: room.category,
      iconUrl: room.iconUrl,
      welcomeMessage: room.welcomeMessage,
      isOfficial: room.isOfficial,
      memberCount: room._count.members,
      moderators: room.moderators.map((m) => ({ userId: m.userId, nickname: m.user.nickname, scope: m.scope })),
      announcements: room.announcements,
      members: room.members.map((m) => ({
        userId: m.userId,
        nickname: m.user.nickname,
        avatarUrl: m.user.avatarUrl,
        role: m.role,
        membershipTier: m.user.membershipTier,
        userRole: m.user.role,
      })),
    },
    messages: items.map((m) => ({
      id: m.id,
      roomId: m.roomId,
      senderId: m.senderId,
      sender: m.sender,
      content: m.content,
      type: m.type,
      replyToId: m.replyToId,
      editedAt: m.editedAt,
      createdAt: m.createdAt,
      reactions: m.reactions,
    })),
    nextCursor: hasMore ? items[items.length - 1]?.id : null,
  })
}
