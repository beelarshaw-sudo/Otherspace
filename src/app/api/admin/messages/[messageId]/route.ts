/**
 * DELETE /api/admin/messages/[messageId] — admin delete any message
 *
 * Body (optional): { reason?: string }
 *
 * Marks the message as deleted, records a ModerationAction + AdminAuditLog,
 * and broadcasts the deletion to the room via socket (handled by the
 * chat-service reading the database state on next poll, or by the client
 * refetching).
 *
 * NOTE: For real-time broadcast of admin deletions, the chat-service
 * should subscribe to a Redis pub/sub channel. In single-instance mode,
 * the deletion is reflected when clients refetch room history.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ messageId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner', 'admin', 'global_mod'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { messageId } = await params
  let body: any = {}
  try { body = await req.json() } catch {}

  const message = await db.message.findUnique({
    where: { id: messageId },
    include: { sender: { select: { id: true, nickname: true } } },
  })
  if (!message) {
    return NextResponse.json({ error: 'Message not found' }, { status: 404 })
  }
  if (message.deletedAt) {
    return NextResponse.json({ ok: true, alreadyDeleted: true })
  }

  const reason = body.reason ? String(body.reason).slice(0, 500) : 'Removed by moderator'

  await db.$transaction([
    db.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), deletedBy: admin.id },
    }),
    db.moderationAction.create({
      data: {
        moderatorId: admin.id,
        targetUserId: message.senderId,
        targetType: 'message',
        targetId: messageId,
        action: 'remove_content',
        reason,
      },
    }),
    db.adminAuditLog.create({
      data: {
        adminId: admin.id,
        action: 'message.delete',
        targetType: 'message',
        targetId: messageId,
        metadata: JSON.stringify({
          senderId: message.senderId,
          senderNickname: message.sender.nickname,
          roomId: message.roomId,
          conversationId: message.conversationId,
          contentPreview: message.content.slice(0, 200),
          reason,
        }),
      },
    }),
  ])

  return NextResponse.json({ ok: true })
}

/**
 * PATCH /api/admin/messages/[messageId] — restore a deleted message
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ messageId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner', 'admin'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { messageId } = await params
  const message = await db.message.findUnique({ where: { id: messageId } })
  if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 })
  if (!message.deletedAt) return NextResponse.json({ ok: true, notDeleted: true })

  await db.$transaction([
    db.message.update({
      where: { id: messageId },
      data: { deletedAt: null, deletedBy: null },
    }),
    db.adminAuditLog.create({
      data: {
        adminId: admin.id,
        action: 'message.restore',
        targetType: 'message',
        targetId: messageId,
        metadata: JSON.stringify({ contentPreview: message.content.slice(0, 200) }),
      },
    }),
  ])
  return NextResponse.json({ ok: true })
}
