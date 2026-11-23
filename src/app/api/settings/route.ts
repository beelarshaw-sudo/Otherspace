/**
 * GET /api/settings — platform settings (public subset)
 * PATCH /api/settings — admin: update platform settings
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

const PUBLIC_SETTINGS = [
  'platform.name', 'platform.tagline', 'platform.maintenance_mode',
  'platform.registration_enabled', 'platform.guest_access_enabled',
  'platform.message_retention_days',
]

export async function GET() {
  const settings = await db.platformSetting.findMany({
    where: { key: { in: PUBLIC_SETTINGS } },
  })
  const map: Record<string, string> = {}
  for (const s of settings) map[s.key] = s.value
  // Defaults
  if (!map['platform.name']) map['platform.name'] = 'OTHERSPACE'
  if (!map['platform.tagline']) map['platform.tagline'] = 'The world is closer than you think.'
  if (!map['platform.maintenance_mode']) map['platform.maintenance_mode'] = 'false'
  if (!map['platform.registration_enabled']) map['platform.registration_enabled'] = 'true'
  if (!map['platform.guest_access_enabled']) map['platform.guest_access_enabled'] = 'true'
  if (!map['platform.message_retention_days']) map['platform.message_retention_days'] = '365'
  return NextResponse.json({ settings: map })
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  if (!['owner','admin'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  let body: any
  try { body = await req.json() } catch { body = {} }
  const updates: { key: string; value: string }[] = body.updates ?? []
  for (const { key, value } of updates) {
    if (typeof key !== 'string' || typeof value !== 'string') continue
    await db.platformSetting.upsert({
      where: { key },
      create: { key, value, type: 'string', category: 'platform', updatedBy: user.id },
      update: { value, updatedBy: user.id },
    })
    await db.adminAuditLog.create({
      data: {
        adminId: user.id,
        action: 'setting.update',
        targetType: 'platform_setting',
        targetId: key,
        metadata: JSON.stringify({ value }),
      },
    })
  }
  return NextResponse.json({ ok: true })
}
