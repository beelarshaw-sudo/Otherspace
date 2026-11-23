/**
 * GET /api/auth/me — current authenticated user
 */
import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ user: null }, { status: 200 })
  if (session.suspended) {
    return NextResponse.json({
      user: null,
      suspended: true,
      reason: session.user.statusReason,
      until: session.user.statusUntil,
    })
  }
  const u = session.user
  // Hydrate languages/interests
  let languages: string[] = []
  let interests: string[] = []
  try { languages = u.languages ? JSON.parse(u.languages) : [] } catch {}
  try { interests = u.interests ? JSON.parse(u.interests) : [] } catch {}
  return NextResponse.json({
    user: {
      id: u.id,
      nickname: u.nickname,
      accountType: u.accountType,
      role: u.role,
      status: u.status,
      membershipTier: u.membershipTier,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      avatarFrame: u.avatarFrame,
      profileTheme: u.profileTheme,
      country: u.country,
      languages,
      interests,
      profileVisibility: u.profileVisibility,
      dmPermission: u.dmPermission,
      showOnline: u.showOnline,
      showLastSeen: u.showLastSeen,
      readReceipts: u.readReceipts,
      interfaceDensity: u.interfaceDensity,
      reducedMotion: u.reducedMotion,
      locale: u.locale,
      ageConfirmed: u.ageConfirmed,
      createdAt: u.createdAt,
    },
  })
}
