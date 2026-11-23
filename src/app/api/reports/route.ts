/**
 * POST /api/reports — file a report
 * GET /api/reports — list reports filed by me
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { rateLimiter, LIMITS } from '@/lib/ratelimit'

const VALID_REASONS = ['harassment','threat','hate','sexual','scam','spam','illegal','other']
const VALID_SUBJECTS = ['message','user','conversation','room']

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  if (!rateLimiter.hit(`report:${user.id}`, LIMITS.REPORT, 60_000)) {
    return NextResponse.json({ error: 'Too many reports. Slow down.' }, { status: 429 })
  }
  let body: any
  try { body = await req.json() } catch { body = {} }
  const subjectType = String(body.subjectType ?? '')
  const subjectId = String(body.subjectId ?? '')
  const reason = String(body.reason ?? '')
  const description = body.description ? String(body.description).slice(0, 1000) : null
  if (!VALID_SUBJECTS.includes(subjectType)) return NextResponse.json({ error: 'Invalid subject type' }, { status: 400 })
  if (!subjectId) return NextResponse.json({ error: 'Missing subject' }, { status: 400 })
  if (!VALID_REASONS.includes(reason)) return NextResponse.json({ error: 'Invalid reason' }, { status: 400 })

  // Snapshot evidence
  let evidence: any = {}
  if (subjectType === 'message') {
    const msg = await db.message.findUnique({
      where: { id: subjectId },
      include: { sender: { select: { id: true, nickname: true } } },
    })
    if (msg) {
      evidence = {
        content: msg.content,
        senderId: msg.senderId,
        senderNickname: msg.sender.nickname,
        createdAt: msg.createdAt,
        roomId: msg.roomId,
        conversationId: msg.conversationId,
      }
    }
  }
  // Resolve subject user id
  let subjectUserId: string | undefined
  if (subjectType === 'user') subjectUserId = subjectId
  else if (subjectType === 'message') {
    const msg = await db.message.findUnique({ where: { id: subjectId } })
    if (msg) subjectUserId = msg.senderId
  }
  const report = await db.report.create({
    data: {
      reporterId: user.id,
      subjectType,
      subjectId,
      subjectUserId,
      reason,
      description,
      evidence: JSON.stringify(evidence),
      priority: reason === 'threat' || reason === 'sexual' || reason === 'illegal' ? 'critical' : 'normal',
    },
  })
  // Notify moderators (anyone with role >= global_mod)
  const mods = await db.user.findMany({
    where: { role: { in: ['owner','admin','global_mod','support'] }, status: 'active' },
    select: { id: true },
  })
  if (mods.length) {
    await db.notification.createMany({
      data: mods.map((m) => ({
        userId: m.id,
        type: 'mod_notice',
        title: 'New report submitted',
        body: `${reason} — ${subjectType}`,
        link: '#/admin/reports',
        metadata: JSON.stringify({ reportId: report.id }),
      })),
    })
  }
  return NextResponse.json({ report })
}

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const reports = await db.report.findMany({
    where: { reporterId: session.user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  return NextResponse.json({ reports })
}
