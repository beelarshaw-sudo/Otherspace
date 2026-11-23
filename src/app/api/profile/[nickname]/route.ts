/**
 * GET /api/profile/[nickname] — public profile
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { normalizeNickname } from '@/lib/auth'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ nickname: string }> },
) {
  const { nickname } = await params
  const normalized = normalizeNickname(decodeURIComponent(nickname))
  const user = await db.user.findUnique({
    where: { normalizedNick: normalized },
    select: {
      id: true,
      nickname: true,
      bio: true,
      avatarUrl: true,
      avatarFrame: true,
      profileTheme: true,
      country: true,
      languages: true,
      interests: true,
      membershipTier: true,
      role: true,
      accountType: true,
      profileVisibility: true,
      showLastSeen: true,
      lastSeenAt: true,
      createdAt: true,
      status: true,
    },
  })
  if (!user || user.status === 'deleted') {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }
  const session = await getSessionUser()
  const isSelf = session?.user.id === user.id
  if (user.profileVisibility === 'private' && !isSelf) {
    return NextResponse.json({ error: 'Profile is private', private: true }, { status: 403 })
  }
  let languages: string[] = []
  let interests: string[] = []
  try { languages = user.languages ? JSON.parse(user.languages) : [] } catch {}
  try { interests = user.interests ? JSON.parse(user.interests) : [] } catch {}
  // Friend status (if logged in)
  let friendStatus: 'none' | 'friends' | 'incoming' | 'outgoing' = 'none'
  if (session && !isSelf) {
    const friend = await db.friendship.findFirst({
      where: {
        OR: [
          { userAId: session.user.id, userBId: user.id },
          { userAId: user.id, userBId: session.user.id },
        ],
      },
    })
    if (friend) friendStatus = 'friends'
    else {
      const outgoing = await db.friendRequest.findFirst({
        where: { senderId: session.user.id, recipientId: user.id, status: 'pending' },
      })
      if (outgoing) friendStatus = 'outgoing'
      else {
        const incoming = await db.friendRequest.findFirst({
          where: { senderId: user.id, recipientId: session.user.id, status: 'pending' },
        })
        if (incoming) friendStatus = 'incoming'
      }
    }
  }
  return NextResponse.json({
    user: {
      ...user,
      languages,
      interests,
      lastSeenAt: user.showLastSeen || isSelf ? user.lastSeenAt : null,
    },
    isSelf,
    friendStatus,
  })
}
