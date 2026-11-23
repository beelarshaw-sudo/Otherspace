/**
 * GET /api/conversations/[conversationId] — full conversation with paginated messages
 * POST /api/conversations/[conversationId]/accept — accept request
 * POST /api/conversations/[conversationId]/decline — decline request
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const { conversationId } = await params

  const membership = await db.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
  })
  if (!membership) {
    // Verify there's a pending request accepted or active conversation
    const request = await db.dMRequest.findFirst({
      where: {
        conversationId,
        OR: [{ senderId: user.id }, { recipientId: user.id }],
      },
    })
    if (!request) {
      return NextResponse.json({ error: 'Not a participant' }, { status: 403 })
    }
    if (request.status === 'pending' && request.recipientId === user.id) {
      // Allow viewing the request message but not the full convo
      return NextResponse.json({ pending: true, request })
    }
    return NextResponse.json({ error: 'Not a participant' }, { status: 403 })
  }

  const convo = await db.conversation.findUnique({
    where: { id: conversationId },
    include: {
      members: {
        include: { user: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, status: true } } },
      },
    },
  })
  if (!convo) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const cursor = req.nextUrl.searchParams.get('cursor')
  const limit = Math.min(100, Number(req.nextUrl.searchParams.get('limit') ?? 50))
  const messages = await db.directMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { sender: { select: { id: true, nickname: true, avatarUrl: true } } },
  })
  const hasMore = messages.length > limit
  const items = (hasMore ? messages.slice(0, limit) : messages).reverse()

  const other = convo.members.find((m) => m.userId !== user.id)
  return NextResponse.json({
    conversationId,
    otherUser: other?.user,
    messages: items.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      sender: m.sender,
      content: m.content,
      readAt: m.readAt,
      createdAt: m.createdAt,
    })),
    nextCursor: hasMore ? items[items.length - 1]?.id : null,
    muted: membership.muted,
  })
}
