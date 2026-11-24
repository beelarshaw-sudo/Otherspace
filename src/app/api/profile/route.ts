/**
 * PATCH /api/profile — update own profile
 * GET /api/profile — own profile + blocked users
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { z } from 'zod'

// SECURITY: Validate avatarUrl to prevent javascript:/data: XSS and SSRF.
// Only allow https: URLs (or null to clear). Reject localhost / private IPs.
const avatarUrlSchema = z.string().max(500).refine((url) => {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    // Block internal/private hosts to prevent SSRF if the URL is ever fetched server-side
    const host = parsed.hostname.toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return false
    if (host.startsWith('10.') || host.startsWith('192.168.')) return false
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false // 172.16/12
    if (host.startsWith('169.254.')) return false // link-local
    return true
  } catch {
    return false
  }
}, 'Avatar URL must be a valid https: URL')

const patchSchema = z.object({
  bio: z.string().max(500).optional(),
  avatarUrl: avatarUrlSchema.optional(),
  avatarFrame: z.enum(['none','gold','plus','supporter']).optional(),
  profileTheme: z.enum(['default','plus','supporter']).optional(),
  country: z.string().max(60).optional(),
  languages: z.array(z.string().max(40)).max(20).optional(),
  interests: z.array(z.string().max(40)).max(20).optional(),
  profileVisibility: z.enum(['public','friends','private']).optional(),
  dmPermission: z.enum(['everyone','friends','none']).optional(),
  showOnline: z.boolean().optional(),
  showLastSeen: z.boolean().optional(),
  readReceipts: z.boolean().optional(),
  interfaceDensity: z.enum(['comfortable','compact']).optional(),
  reducedMotion: z.boolean().optional(),
  locale: z.string().max(10).optional(),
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
