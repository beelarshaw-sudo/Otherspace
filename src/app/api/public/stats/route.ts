/**
 * GET /api/public/stats — landing page stats (genuine numbers)
 */
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  const now = Date.now()
  const fiveMinAgo = new Date(now - 5 * 60 * 1000)
  const [totalRooms, onlineUsers, totalMembers] = await Promise.all([
    db.room.count({ where: { status: 'active', visibility: 'public' } }),
    db.user.count({ where: { lastSeenAt: { gte: fiveMinAgo }, status: 'active' } }),
    db.roomMember.count(),
  ])
  // Recent rooms with message counts (last 24h activity)
  const recentRooms = await db.room.findMany({
    where: { status: 'active', visibility: 'public' },
    orderBy: { updatedAt: 'desc' },
    take: 6,
    include: {
      _count: { select: { members: true } },
    },
  })
  return NextResponse.json({
    online: onlineUsers,
    activeCommunities: totalRooms,
    totalMembers,
    recentRooms: recentRooms.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      category: r.category,
      isOfficial: r.isOfficial,
      memberCount: r._count.members,
    })),
  })
}
