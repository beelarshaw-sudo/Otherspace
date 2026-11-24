/**
 * OTHERSPACE seed script.
 * Run with: bun run scripts/seed.ts
 */
import { PrismaClient } from '@prisma/client'
import crypto from 'crypto'

const db = new PrismaClient()

const PUBLIC_ROOMS = [
  { name: 'Global Lounge', description: 'The main gathering place. Say hello to the world.', category: 'general', welcomeMessage: 'Welcome to the Global Lounge — the heart of OTHERSPACE.' },
  { name: 'Friendship', description: 'Looking to make new friends? Start here.', category: 'community', welcomeMessage: 'Be kind. Be curious. Make a friend.' },
  { name: 'Late Night', description: 'For the night owls, the thinkers, the restless.', category: 'community', welcomeMessage: 'The night is yours.' },
  { name: 'Intellectual Discussions', description: 'Deep conversations about ideas, science, philosophy.', category: 'discussion', welcomeMessage: 'Bring sources. Stay civil. Change minds.' },
  { name: 'Relationships', description: 'Talk about love, dating, and human connection.', category: 'community', welcomeMessage: 'Listen first. Advice with care.' },
  { name: 'Technology', description: 'Tech news, programming, gadgets, and the future.', category: 'tech', welcomeMessage: 'Show your stack.' },
  { name: 'Gaming', description: 'From indie gems to AAA — all gamers welcome.', category: 'entertainment', welcomeMessage: 'GG. No toxic behavior.' },
  { name: 'Music', description: 'Share what you are listening to right now.', category: 'entertainment', welcomeMessage: 'Drop a track.' },
  { name: 'Travel', description: 'Stories, tips, and dreams of faraway places.', category: 'lifestyle', welcomeMessage: 'Where to next?' },
  { name: 'Language Exchange', description: 'Practice languages with native speakers.', category: 'learning', welcomeMessage: 'Be patient. We are all learning.' },
]

async function main() {
  console.log('Seeding OTHERSPACE...')

  const reserved = ['admin','administrator','moderator','mod','system','otherspace','official','staff','support','help','owner','root','sysop','everyone','all','announce','announcement','bot','service','team','security','verified','dev','developer','founder']
  for (const n of reserved) {
    await db.nickname.upsert({
      where: { normalized: n.toLowerCase() },
      create: { nickname: n, normalized: n.toLowerCase(), isSystemReserved: true },
      update: {},
    })
  }

  // SECURITY: Require an explicit admin password from the environment.
  // Never fall back to a hardcoded default in production.
  const adminPassword = process.env.OS_ADMIN_PASSWORD
  if (!adminPassword || adminPassword.length < 12) {
    console.error('SECURITY: Set OS_ADMIN_PASSWORD (min 12 chars) in your .env before seeding.')
    console.error('Example: export OS_ADMIN_PASSWORD="$(openssl rand -base64 24)"')
    process.exit(1)
  }
  const salt = crypto.randomBytes(16).toString('hex')
  const passwordHash = salt + ':' + crypto.pbkdf2Sync(adminPassword, salt, 100000, 64, 'sha512').toString('hex')
  const admin = await db.user.upsert({
    where: { normalizedNick: 'admin' },
    create: {
      nickname: 'admin',
      normalizedNick: 'admin',
      accountType: 'registered',
      email: 'admin@otherspace.local',
      passwordHash,
      role: 'owner',
      status: 'active',
      ageConfirmed: true,
      membershipTier: 'supporter',
      bio: 'OTHERSPACE platform owner.',
    },
    update: {
      role: 'owner',
      passwordHash,
      email: 'admin@otherspace.local',
      accountType: 'registered',
    },
  })
  console.log(`Admin user ready: nickname=admin id=${admin.id}`)

  for (const r of PUBLIC_ROOMS) {
    const slug = r.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
    const existing = await db.room.findFirst({ where: { slug } })
    if (existing) {
      await db.room.update({ where: { id: existing.id }, data: { description: r.description, welcomeMessage: r.welcomeMessage } })
      continue
    }
    const room = await db.room.create({
      data: {
        slug,
        name: r.name,
        description: r.description,
        category: r.category,
        visibility: 'public',
        status: 'active',
        ownerId: admin.id,
        isOfficial: true,
        welcomeMessage: r.welcomeMessage,
      },
    })
    await db.roomMember.create({
      data: { roomId: room.id, userId: admin.id, role: 'owner' },
    })
    await db.message.create({
      data: {
        roomId: room.id,
        senderId: admin.id,
        content: r.welcomeMessage,
        type: 'system',
      },
    })
    console.log(`  room: ${r.name}`)
  }

  const plans = [
    {
      tier: 'plus',
      name: 'OTHERSPACE PLUS',
      description: 'Reserved nickname, premium themes, ad-free.',
      priceMonthly: 399,
      features: JSON.stringify(['Reserved nickname','Premium profile themes','Avatar frames','Custom profile backgrounds','Exclusive cosmetic effects','Premium badge','Ad-free experience']),
    },
    {
      tier: 'supporter',
      name: 'OTHERSPACE SUPPORTER',
      description: 'Everything in Plus + exclusive cosmetics.',
      priceMonthly: 799,
      features: JSON.stringify(['Everything in PLUS','Additional profile customization','Supporter badge','Exclusive cosmetic collections']),
    },
  ]
  for (const p of plans) {
    await db.membershipPlan.upsert({
      where: { tier: p.tier },
      create: { ...p, active: true },
      update: { ...p, active: true },
    })
  }

  const settings = [
    { key: 'platform.name', value: 'OTHERSPACE', type: 'string', category: 'platform' },
    { key: 'platform.tagline', value: 'The world is closer than you think.', type: 'string', category: 'platform' },
    { key: 'platform.maintenance_mode', value: 'false', type: 'boolean', category: 'platform' },
    { key: 'platform.registration_enabled', value: 'true', type: 'boolean', category: 'platform' },
    { key: 'platform.guest_access_enabled', value: 'true', type: 'boolean', category: 'platform' },
    { key: 'platform.message_retention_days', value: '365', type: 'number', category: 'platform' },
  ]
  for (const s of settings) {
    await db.platformSetting.upsert({
      where: { key: s.key },
      create: { ...s },
      update: { value: s.value },
    })
  }

  console.log('Seed complete.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => db.$disconnect())
