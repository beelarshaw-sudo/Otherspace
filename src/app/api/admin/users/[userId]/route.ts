/**
 * PATCH /api/admin/users/[userId] — change user status (suspend/ban/restore/restrict)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = session.user
  if (!['owner','admin','global_mod'].includes(admin.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { userId } = await params
  let body: any
  try { body = await req.json() } catch { body = {} }
  const action = String(body.action ?? '') // suspend | ban | restore | restrict | setRole
  const reason = body.reason ? String(body.reason).slice(0, 500) : null
  // SECURITY: validate durationMinutes to prevent NaN/Infinity/Invalid Date
  let durationMinutes: number | null = null
  if (body.durationMinutes != null) {
    const n = Number(body.durationMinutes)
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0 || n > 525600) {
      return NextResponse.json(
        { error: 'durationMinutes must be a positive integer up to 525600 (1 year)' },
        { status: 400 },
      )
    }
    durationMinutes = n
  }
  const target = await db.user.findUnique({ where: { id: userId } })
  if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  // Prevent self-action
  if (target.id === admin.id) return NextResponse.json({ error: 'Cannot modify self' }, { status: 400 })
  // Prevent modifying higher roles
  const roleRank: Record<string, number> = { user: 0, room_mod: 1, support: 2, global_mod: 3, admin: 4, owner: 5 }
  if (roleRank[target.role] > roleRank[admin.role]) {
    return NextResponse.json({ error: 'Cannot modify a higher-ranked user' }, { status: 403 })
  }

  let newStatus = target.status
  let newStatusUntil: Date | null = null
  let newRole = target.role

  if (action === 'suspend') {
    newStatus = 'suspended'
    newStatusUntil = durationMinutes ? new Date(Date.now() + durationMinutes * 60_000) : null
  } else if (action === 'ban') {
    newStatus = 'banned'
  } else if (action === 'restore') {
    newStatus = 'active'
    newStatusUntil = null
  } else if (action === 'setRole') {
    const role = String(body.role ?? '')
    if (!['user','room_mod','support','global_mod','admin','owner'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    if (admin.role !== 'owner' && role === 'owner') {
      return NextResponse.json({ error: 'Only owner can assign owner role' }, { status: 403 })
    }
    newRole = role
  } else {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }

  await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: {
        status: newStatus,
        statusReason: reason,
        statusUntil: newStatusUntil,
        role: newRole,
      },
    }),
    db.moderationAction.create({
      data: {
        moderatorId: admin.id,
        targetUserId: userId,
        targetType: 'user',
        targetId: userId,
        action,
        reason,
        duration: durationMinutes,
      },
    }),
    db.adminAuditLog.create({
      data: {
        adminId: admin.id,
        action: `user.${action}`,
        targetType: 'user',
        targetId: userId,
        metadata: JSON.stringify({ reason, durationMinutes, newStatus, newRole }),
      },
    }),
  ])

  // If suspending/banning, revoke their sessions
  if (action === 'suspend' || action === 'ban') {
    await db.guestSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }
  return NextResponse.json({ ok: true })
}
