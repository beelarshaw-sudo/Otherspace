/**
 * GET /api/rooms — list public rooms
 * POST /api/rooms — create room (registered users with permissions)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category')
  const q = req.nextUrl.searchParams.get('q')?.trim()
  const sort = req.nextUrl.searchParams.get('sort') ?? 'recent' // recent | popular | trending

  const where: any = { visibility: 'public', status: 'active' }
  if (category && category !== 'all') where.category = category
  if (q) where.name = { contains: q }

  let orderBy: any = { updatedAt: 'desc' }
  if (sort === 'popular') orderBy = { members: { _count: 'desc' } }

  const rooms = await db.room.findMany({
    where,
    orderBy,
    take: 100,
    include: {
      _count: { select: { members: true, messages: true } },
    },
  })

  // Compute online counts via the chat service presence (in-memory, not available here).
  // We expose member + message counts instead. Online counts are delivered via socket.
  return NextResponse.json({
    rooms: rooms.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      category: r.category,
      visibility: r.visibility,
      status: r.status,
      iconUrl: r.iconUrl,
      isOfficial: r.isOfficial,
      memberCount: r._count.members,
      messageCount: r._count.messages,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  if (user.status !== 'active') return NextResponse.json({ error: 'Account restricted' }, { status: 403 })
  // Only registered users can create private rooms
  if (user.accountType !== 'registered') {
    return NextResponse.json({ error: 'Register an account to create rooms.' }, { status: 403 })
  }
  let body: any
  try { body = await req.json() } catch { body = {} }
  const name = String(body.name ?? '').trim()
  if (name.length < 3 || name.length > 40) {
    return NextResponse.json({ error: 'Name must be 3-40 characters' }, { status: 400 })
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') + '-' + Math.random().toString(36).slice(2, 6)
  const description = body.description ? String(body.description).slice(0, 240) : null
  // SECURITY: category allowlist prevents arbitrary category injection
  const VALID_CATEGORIES = ['general', 'community', 'discussion', 'tech', 'entertainment', 'lifestyle', 'learning']
  const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'general'
  const visibility = body.visibility === 'private' ? 'private' : 'public'
  const room = await db.room.create({
    data: {
      slug,
      name,
      description,
      category,
      visibility,
      ownerId: user.id,
    },
  })
  await db.roomMember.create({
    data: { roomId: room.id, userId: user.id, role: 'owner' },
  })
  return NextResponse.json({ room })
}
