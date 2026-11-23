import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

/** POST /api/friends/[requestId]/accept */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ requestId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const { requestId } = await params
  const req = await db.friendRequest.findUnique({ where: { id: requestId } })
  if (!req || req.recipientId !== user.id || req.status !== 'pending') {
    return NextResponse.json({ error: 'Request not found' }, { status: 404 })
  }
  await db.$transaction([
    db.friendship.create({ data: { userAId: req.senderId, userBId: user.id } }),
    db.friendRequest.update({ where: { id: requestId }, data: { status: 'accepted', decidedAt: new Date() } }),
    db.notification.create({
      data: {
        userId: req.senderId,
        type: 'friend_accept',
        title: `${user.nickname} accepted your friend request`,
        actorId: user.id,
        link: '#/friends',
      },
    }),
  ])
  return NextResponse.json({ ok: true })
}
