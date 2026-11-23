/**
 * GET /api/friends — friend list + pending requests
 * POST /api/friends — send friend request { recipientId }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const friendships = await db.friendship.findMany({
    where: { OR: [{ userAId: user.id }, { userBId: user.id }] },
    include: {
      userA: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, status: true, lastSeenAt: true, showOnline: true } },
      userB: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, status: true, lastSeenAt: true, showOnline: true } },
    },
  })
  const friends = friendships.map((f) => {
    const other = f.userAId === user.id ? f.userB : f.userA
    return {
      id: other.id,
      nickname: other.nickname,
      avatarUrl: other.avatarUrl,
      membershipTier: other.membershipTier,
      status: other.status,
      lastSeenAt: other.lastSeenAt,
      showOnline: other.showOnline,
      friendsSince: f.createdAt,
    }
  })
  const incoming = await db.friendRequest.findMany({
    where: { recipientId: user.id, status: 'pending' },
    include: { sender: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true } } },
    orderBy: { createdAt: 'desc' },
  })
  const outgoing = await db.friendRequest.findMany({
    where: { senderId: user.id, status: 'pending' },
    include: { recipient: { select: { id: true, nickname: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ friends, incoming, outgoing })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  if (user.status !== 'active') return NextResponse.json({ error: 'Account restricted' }, { status: 403 })

  if (!rateLimiter.hit(`fr:${user.id}`, LIMITS.FRIEND_REQUEST, 60_000)) {
    return NextResponse.json({ error: 'Too many requests. Slow down.' }, { status: 429 })
  }

  let body: any
  try { body = await req.json() } catch { body = {} }
  const recipientId = String(body.recipientId ?? '')
  if (!recipientId || recipientId === user.id) {
    return NextResponse.json({ error: 'Invalid recipient' }, { status: 400 })
  }
  const recipient = await db.user.findUnique({ where: { id: recipientId } })
  if (!recipient) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Already friends?
  const already = await db.friendship.findFirst({
    where: {
      OR: [
        { userAId: user.id, userBId: recipientId },
        { userAId: recipientId, userBId: user.id },
      ],
    },
  })
  if (already) return NextResponse.json({ error: 'Already friends' }, { status: 409 })

  // Existing pending request?
  const existing = await db.friendRequest.findFirst({
    where: {
      OR: [
        { senderId: user.id, recipientId, status: 'pending' },
        { senderId: recipientId, recipientId: user.id, status: 'pending' },
      ],
    },
  })
  if (existing) {
    if (existing.senderId === recipientId) {
      // Auto-accept reverse request
      await db.$transaction([
        db.friendship.create({ data: { userAId: existing.senderId, userBId: user.id } }),
        db.friendRequest.update({ where: { id: existing.id }, data: { status: 'accepted', decidedAt: new Date() } }),
        db.notification.create({
          data: {
            userId: existing.senderId,
            type: 'friend_accept',
            title: `${user.nickname} accepted your friend request`,
            actorId: user.id,
            link: '#/friends',
          },
        }),
      ])
      return NextResponse.json({ ok: true, autoAccepted: true })
    }
    return NextResponse.json({ error: 'Already requested' }, { status: 409 })
  }

  const request = await db.friendRequest.create({
    data: { senderId: user.id, recipientId, message: body.message ? String(body.message).slice(0, 200) : null },
  })
  await db.notification.create({
    data: {
      userId: recipientId,
      type: 'friend_request',
      title: `${user.nickname} sent you a friend request`,
      actorId: user.id,
      link: '#/friends',
      metadata: JSON.stringify({ requestId: request.id }),
    },
  })
  return NextResponse.json({ request })
}
