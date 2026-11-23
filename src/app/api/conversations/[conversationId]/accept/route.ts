import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

/** POST /api/conversations/[conversationId]/accept */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const { conversationId } = await params

  // Find the pending request where this user is the recipient
  const request = await db.dMRequest.findFirst({
    where: { conversationId, recipientId: user.id, status: 'pending' },
  })
  if (!request) return NextResponse.json({ error: 'No pending request' }, { status: 404 })

  // Add both members to the conversation
  await db.$transaction([
    db.conversationMember.upsert({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      create: { conversationId, userId: user.id },
      update: { hidden: false },
    }),
    db.conversationMember.upsert({
      where: { conversationId_userId: { conversationId, userId: request.senderId } },
      create: { conversationId, userId: request.senderId },
      update: { hidden: false },
    }),
    db.dMRequest.update({ where: { id: request.id }, data: { status: 'accepted', decidedAt: new Date() } }),
    db.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
    // The original request message becomes the first DM
    db.directMessage.create({
      data: { conversationId, senderId: request.senderId, recipientId: user.id, content: request.message ?? '(no message)' },
    }),
    // Notify the sender that the request was accepted
    db.notification.create({
      data: {
        userId: request.senderId,
        type: 'dm_accept',
        title: `${user.nickname} accepted your message request`,
        body: 'You can now chat privately.',
        actorId: user.id,
        link: `#/messages/${conversationId}`,
      },
    }),
  ])
  return NextResponse.json({ ok: true })
}
