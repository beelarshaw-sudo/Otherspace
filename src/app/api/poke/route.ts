/**
 * POST /api/poke
 * Body: { targetId, type? }
 *
 * Poke logic:
 * - User A pokes User B → creates a Poke record (fromId=A, toId=B)
 * - User A CANNOT poke B again until B pokes A back
 * - When B pokes A, the existing poke from A→B is marked returned=true,
 *   AND a new poke from B→A is created. Now A can poke B again.
 * - Pokes respect blocks (blocked users can't poke)
 *
 * Real-time delivery: the chat-service listens for a Redis pub/sub event
 * (or directly via socket.io in single-instance mode). For simplicity,
 * we emit the poke via socket to the target user's user: channel.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { rateLimiter } from '@/lib/ratelimit'

const VALID_TYPES = ['poke', 'wave', 'highfive', 'nudge']
const TYPE_EMOJI: Record<string, string> = {
  poke: '👉',
  wave: '👋',
  highfive: '🙌',
  nudge: '🫳',
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session

  if (!rateLimiter.hit(`poke:${user.id}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many pokes. Slow down.' }, { status: 429 })
  }

  let body: any
  try { body = await req.json() } catch { body = {} }
  const targetId = String(body.targetId ?? '')
  const type = VALID_TYPES.includes(body.type) ? body.type : 'poke'

  if (!targetId || targetId === user.id) {
    return NextResponse.json({ error: 'Invalid target' }, { status: 400 })
  }

  const target = await db.user.findUnique({ where: { id: targetId } })
  if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Check block
  const blocked = await db.block.findUnique({
    where: { initiatorId_targetId: { initiatorId: targetId, targetId: user.id } },
  })
  if (blocked) {
    return NextResponse.json({ error: 'You cannot interact with this user.' }, { status: 403 })
  }

  // Check if there's an existing unreturned poke from user → target
  const existingOutgoing = await db.poke.findUnique({
    where: { fromId_toId: { fromId: user.id, toId: targetId } },
  })

  if (existingOutgoing && !existingOutgoing.returned) {
    return NextResponse.json({
      error: `You already poked ${target.nickname}. Wait for them to poke back!`,
      alreadyPoked: true,
      pokedAt: existingOutgoing.createdAt,
    }, { status: 409 })
  }

  // Check if the target has poked the user (and it hasn't been returned yet)
  const incomingPoke = await db.poke.findUnique({
    where: { fromId_toId: { fromId: targetId, toId: user.id } },
  })

  if (incomingPoke && !incomingPoke.returned) {
    // This is a poke-back! Mark the incoming poke as returned.
    await db.poke.update({
      where: { id: incomingPoke.id },
      data: { returned: true },
    })
    // Create notification for the target
    await db.notification.create({
      data: {
        userId: targetId,
        type: 'poke',
        title: `${user.nickname} poked you back! ${TYPE_EMOJI[type]}`,
        actorId: user.id,
        link: '#/messages',
        metadata: JSON.stringify({ pokeType: type }),
      },
    })
    // Upsert the new poke from user → target
    await db.poke.upsert({
      where: { fromId_toId: { fromId: user.id, toId: targetId } },
      create: { fromId: user.id, toId: targetId, type },
      update: { type, returned: false, createdAt: new Date() },
    })
    return NextResponse.json({
      ok: true,
      message: `${TYPE_EMOJI[type]} You poked ${target.nickname} back!`,
      returned: true,
    })
  }

  // Normal poke: create or update the poke record
  await db.poke.upsert({
    where: { fromId_toId: { fromId: user.id, toId: targetId } },
    create: { fromId: user.id, toId: targetId, type },
    update: { type, returned: false, createdAt: new Date() },
  })

  // Create notification
  await db.notification.create({
    data: {
      userId: targetId,
      type: 'poke',
      title: `${user.nickname} ${type === 'poke' ? 'poked' : type === 'wave' ? 'waved at' : type === 'highfive' ? 'high-fived' : 'nudged'} you! ${TYPE_EMOJI[type]}`,
      actorId: user.id,
      link: '#/messages',
      metadata: JSON.stringify({ pokeType: type, fromNickname: user.nickname }),
    },
  })

  return NextResponse.json({
    ok: true,
    message: `${TYPE_EMOJI[type]} You ${type === 'poke' ? 'poked' : type === 'wave' ? 'waved at' : type === 'highfive' ? 'high-fived' : 'nudged'} ${target.nickname}!`,
  })
}

/**
 * GET /api/poke — list pokes involving the current user
 */
export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session

  const [sent, received] = await Promise.all([
    db.poke.findMany({
      where: { fromId: user.id },
      include: { to: { select: { id: true, nickname: true, avatarUrl: true, status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    db.poke.findMany({
      where: { toId: user.id, returned: false },
      include: { from: { select: { id: true, nickname: true, avatarUrl: true, status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ])

  return NextResponse.json({
    sent: sent.map(p => ({
      id: p.id,
      to: p.to,
      type: p.type,
      returned: p.returned,
      canPokeAgain: p.returned,
      createdAt: p.createdAt,
    })),
    received: received.map(p => ({
      id: p.id,
      from: p.from,
      type: p.type,
      createdAt: p.createdAt,
    })),
  })
}
