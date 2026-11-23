/**
 * POST /api/friends/remove — remove friendship
 * Body: { friendId }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { body = {} }
  const friendId = String(body.friendId ?? '')
  if (!friendId) return NextResponse.json({ error: 'Missing friendId' }, { status: 400 })
  await db.friendship.deleteMany({
    where: {
      OR: [
        { userAId: user.id, userBId: friendId },
        { userAId: friendId, userBId: user.id },
      ],
    },
  })
  return NextResponse.json({ ok: true })
}
