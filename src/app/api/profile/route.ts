/**
 * PATCH /api/profile — update own profile
 * GET /api/profile — own profile + blocked users
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { z } from 'zod'

const patchSchema = z.object({
  bio: z.string().max(500).optional(),
  avatarUrl: z.string().max(500).optional(),
  avatarFrame: z.enum(['none','gold','plus','supporter']).optional(),
  profileTheme: z.enum(['default','plus','supporter']).optional(),
  country: z.string().max(60).optional(),
  languages: z.array(z.string()).optional(),
  interests: z.array(z.string()).optional(),
  profileVisibility: z.enum(['public','friends','private']).optional(),
  dmPermission: z.enum(['everyone','friends','none']).optional(),
  showOnline: z.boolean().optional(),
  showLastSeen: z.boolean().optional(),
  readReceipts: z.boolean().optional(),
  interfaceDensity: z.enum(['comfortable','compact']).optional(),
  reducedMotion: z.boolean().optional(),
  locale: z.string().optional(),
}).strict()

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const u = session.user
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

export async function PATCH(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 })
  }
  const data: any = { ...parsed.data }
  if (data.languages) data.languages = JSON.stringify(data.languages)
  if (data.interests) data.interests = JSON.stringify(data.interests)
  // Restrict premium-only fields for free members
  if (user.membershipTier === 'free') {
    if (data.avatarFrame && data.avatarFrame !== 'none' && data.avatarFrame !== 'gold') {
      return NextResponse.json({ error: 'Premium membership required for this frame.' }, { status: 403 })
    }
    if (data.profileTheme && data.profileTheme !== 'default') {
      return NextResponse.json({ error: 'Premium membership required for this theme.' }, { status: 403 })
    }
  }
  const updated = await db.user.update({
    where: { id: user.id },
    data,
  })
  return NextResponse.json({ ok: true, user: { id: updated.id, nickname: updated.nickname } })
}
