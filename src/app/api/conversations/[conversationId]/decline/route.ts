import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

/** POST /api/conversations/[conversationId]/decline */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const { conversationId } = await params
  const request = await db.dMRequest.findFirst({
    where: { conversationId, recipientId: user.id, status: 'pending' },
  })
  if (!request) return NextResponse.json({ error: 'No pending request' }, { status: 404 })
  await db.dMRequest.update({
    where: { id: request.id },
    data: { status: 'declined', decidedAt: new Date() },
  })
  // Hide the placeholder conversation
  await db.conversation.delete({ where: { id: conversationId } }).catch(() => {})
  return NextResponse.json({ ok: true })
}
