/**
 * GET /api/admin/overview — real platform metrics
 */
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

const DAY = 1000 * 60 * 60 * 24

export async function GET() {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['owner','admin','global_mod','support'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const now = Date.now()
  const dayAgo = new Date(now - DAY)
  const weekAgo = new Date(now - 7 * DAY)
  const monthAgo = new Date(now - 30 * DAY)

  const [
    totalUsers, totalGuests, totalRegistered, totalRooms, activeRooms,
    totalMessages, totalConversations, pendingReports, suspendedUsers,
    premiumMembers, plusMembers, supporterMembers, onlineCount,
    dau, wau, mau,
  ] = await Promise.all([
    db.user.count({ where: { status: { not: 'deleted' } } }),
    db.user.count({ where: { accountType: 'guest', status: { not: 'deleted' } } }),
    db.user.count({ where: { accountType: 'registered', status: { not: 'deleted' } } }),
    db.room.count(),
    db.room.count({ where: { status: 'active' } }),
    db.message.count(),
    db.conversation.count(),
    db.report.count({ where: { status: 'pending' } }),
    db.user.count({ where: { status: 'suspended' } }),
    db.user.count({ where: { membershipTier: { in: ['plus','supporter'] }, status: { not: 'deleted' } } }),
    db.user.count({ where: { membershipTier: 'plus' } }),
    db.user.count({ where: { membershipTier: 'supporter' } }),
    // Approximate online count: users with lastSeenAt in last 5 min
    db.user.count({ where: { lastSeenAt: { gte: new Date(now - 5 * 60 * 1000) } } }),
    db.user.count({ where: { lastSeenAt: { gte: dayAgo } } }),
    db.user.count({ where: { lastSeenAt: { gte: weekAgo } } }),
    db.user.count({ where: { lastSeenAt: { gte: monthAgo } } }),
  ])

  // Revenue approximation (this month)
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const payments = await db.payment.findMany({
    where: { status: 'succeeded', createdAt: { gte: monthStart } },
    select: { amount: true },
  })
  const mrrCents = payments.reduce((s, p) => s + p.amount, 0)

  return NextResponse.json({
    online: onlineCount,
    dau, wau, mau,
    totalUsers,
    totalGuests,
    totalRegistered,
    totalRooms,
    activeRooms,
    totalMessages,
    totalConversations,
    pendingReports,
    suspendedUsers,
    premiumMembers,
    plusMembers,
    supporterMembers,
    mrrCents,
    mrrDisplay: `$${(mrrCents / 100).toFixed(2)}`,
  })
}
