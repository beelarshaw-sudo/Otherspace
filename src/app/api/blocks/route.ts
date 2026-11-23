/**
 * POST /api/blocks — block a user
 * GET /api/blocks — list blocked users
 * DELETE /api/blocks — unblock
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const blocks = await db.block.findMany({
    where: { initiatorId: user.id },
    include: { target: { select: { id: true, nickname: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ blocks: blocks.map((b) => ({ id: b.id, target: b.target, createdAt: b.createdAt, reason: b.reason })) })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { body = {} }
  const targetId = String(body.targetId ?? '')
  if (!targetId || targetId === user.id) {
    return NextResponse.json({ error: 'Invalid target' }, { status: 400 })
  }
  const target = await db.user.findUnique({ where: { id: targetId } })
  if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  try {
    const block = await db.block.create({
      data: { initiatorId: user.id, targetId, reason: body.reason ? String(body.reason).slice(0, 200) : null },
    })
    // Remove any friendship
    await db.friendship.deleteMany({
      where: {
        OR: [
          { userAId: user.id, userBId: targetId },
          { userAId: targetId, userBId: user.id },
        ],
      },
    })
    return NextResponse.json({ block })
  } catch (err: any) {
    if (err?.code === 'P2002') return NextResponse.json({ ok: true, alreadyBlocked: true })
    return NextResponse.json({ error: 'Could not block user' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  const targetId = req.nextUrl.searchParams.get('targetId')
  if (!targetId) return NextResponse.json({ error: 'Missing targetId' }, { status: 400 })
  await db.block.deleteMany({ where: { initiatorId: user.id, targetId } })
  return NextResponse.json({ ok: true })
}
