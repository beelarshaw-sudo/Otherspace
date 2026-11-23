import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

/** POST /api/friends/[requestId]/decline
 *  - Recipient declines an incoming request
 *  - Sender cancels their own outgoing request
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ requestId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const { requestId } = await params
  const req = await db.friendRequest.findUnique({ where: { id: requestId } })
  if (!req || req.status !== 'pending') {
    return NextResponse.json({ error: 'Request not found' }, { status: 404 })
  }
  // Either party may close a pending request:
  //  - recipientId === user.id → decline
  //  - senderId === user.id   → cancel own outgoing request
  if (req.recipientId !== user.id && req.senderId !== user.id) {
    return NextResponse.json({ error: 'Request not found' }, { status: 404 })
  }
  await db.friendRequest.update({
    where: { id: requestId },
    data: { status: 'declined', decidedAt: new Date() },
  })
  return NextResponse.json({ ok: true })
}
