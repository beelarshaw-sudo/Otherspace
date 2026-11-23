/**
 * GET /api/conversations — list current user's DM conversations + pending requests
 * POST /api/conversations — start a DM request (recipientId + message)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session

  const memberships = await db.conversationMember.findMany({
    where: { userId: user.id, hidden: false },
    include: {
      conversation: {
        include: {
          members: {
            include: { user: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, status: true } } },
          },
          directMessages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { id: true, nickname: true } } },
          },
        },
      },
    },
    orderBy: { conversation: { updatedAt: 'desc' } },
  })

  const conversations = memberships.map((m) => {
    const other = m.conversation.members.find((x) => x.userId !== user.id)
    const last = m.conversation.directMessages[0]
    return {
      conversationId: m.conversationId,
      otherUser: other?.user,
      lastMessage: last ? {
        id: last.id,
        content: last.content,
        senderId: last.senderId,
        createdAt: last.createdAt,
      } : null,
      lastReadAt: m.lastReadAt,
      muted: m.muted,
      hidden: m.hidden,
    }
  })

  // Pending incoming DM requests
  const incomingRequests = await db.dMRequest.findMany({
    where: { recipientId: user.id, status: 'pending' },
    include: { sender: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true } } },
    orderBy: { createdAt: 'desc' },
  })

  // Outgoing requests
  const outgoingRequests = await db.dMRequest.findMany({
    where: { senderId: user.id, status: 'pending' },
    include: { recipient: { select: { id: true, nickname: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ conversations, incomingRequests, outgoingRequests })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  if (user.status !== 'active') return NextResponse.json({ error: 'Account restricted' }, { status: 403 })

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (!rateLimiter.hit(`dmreq:${user.id}`, LIMITS.DM_REQUEST, 60_000)) {
    return NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 })
  }

  let body: any
  try { body = await req.json() } catch { body = {} }
  const recipientId = String(body.recipientId ?? '')
  const message = String(body.message ?? '').trim()
  if (!recipientId || recipientId === user.id) {
    return NextResponse.json({ error: 'Invalid recipient' }, { status: 400 })
  }
  if (message.length > 500) {
    return NextResponse.json({ error: 'Message too long' }, { status: 400 })
  }

  const recipient = await db.user.findUnique({ where: { id: recipientId } })
  if (!recipient) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Check block
  const blockedByRecipient = await db.block.findUnique({
    where: { initiatorId_targetId: { initiatorId: recipientId, targetId: user.id } },
  })
  if (blockedByRecipient) {
    return NextResponse.json({ error: 'You cannot message this user.' }, { status: 403 })
  }

  // Check recipient DM permission
  if (recipient.dmPermission === 'none') {
    return NextResponse.json({ error: 'This user does not accept message requests.' }, { status: 403 })
  }
  if (recipient.dmPermission === 'friends') {
    const friends = await db.friendship.findFirst({
      where: {
        OR: [
          { userAId: user.id, userBId: recipientId },
          { userAId: recipientId, userBId: user.id },
        ],
      },
    })
    if (!friends) {
      return NextResponse.json({ error: 'This user only accepts messages from friends.' }, { status: 403 })
    }
  }

  // Check for existing conversation or pending request
  const existingRequest = await db.dMRequest.findFirst({
    where: {
      OR: [
        { senderId: user.id, recipientId, status: 'pending' },
        { senderId: recipientId, recipientId: user.id, status: 'pending' },
      ],
    },
  })
  if (existingRequest) {
    return NextResponse.json({ error: 'A request is already pending.' }, { status: 409 })
  }

  // Check for existing conversation between these two users
  const myMemberships = await db.conversationMember.findMany({
    where: { userId: user.id },
    include: { conversation: { include: { members: true } } },
  })
  const existing = myMemberships.find((m) => {
    if (m.conversation.type !== 'dm') return false
    return m.conversation.members.some((x) => x.userId === recipientId)
  })

  if (existing) {
    // Already have a conversation — just send directly
    const dm = await db.directMessage.create({
      data: { conversationId: existing.conversationId, senderId: user.id, recipientId, content: message },
    })
    return NextResponse.json({ conversationId: existing.conversationId, directMessage: dm })
  }

  // Create DM request + conversation placeholder
  const conversation = await db.conversation.create({ data: { type: 'dm' } })
  const request = await db.dMRequest.create({
    data: {
      senderId: user.id,
      recipientId,
      conversationId: conversation.id,
      message,
    },
  })
  // Notify recipient
  await db.notification.create({
    data: {
      userId: recipientId,
      type: 'dm_request',
      title: `New message request from ${user.nickname}`,
      body: message.slice(0, 120),
      actorId: user.id,
      link: '#/messages',
      metadata: JSON.stringify({ requestId: request.id, conversationId: conversation.id }),
    },
  })
  return NextResponse.json({ request })
}
