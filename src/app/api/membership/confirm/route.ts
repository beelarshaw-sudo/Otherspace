/**
 * POST /api/membership/confirm
 * Sandbox: client confirms payment. This simulates the provider webhook.
 *
 * SECURITY NOTE: In production, never activate a subscription based on a
 * client-side call alone. Always wait for the signed provider webhook and
 * verify its signature against your webhook secret.
 *
 * This sandbox endpoint is the equivalent of the webhook for testing.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { body = {} }
  const providerPaymentId = String(body.providerPaymentId ?? '')
  if (!providerPaymentId) return NextResponse.json({ error: 'Missing payment id' }, { status: 400 })
  const payment = await db.payment.findUnique({
    where: { providerPaymentId },
    include: { subscription: { include: { plan: true } } },
  })
  if (!payment || payment.userId !== user.id) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  }
  if (payment.status === 'succeeded') {
    return NextResponse.json({ ok: true, alreadyActive: true })
  }
  // Simulate webhook verification
  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { status: 'succeeded' } }),
    db.subscription.update({
      where: { id: payment.subscriptionId },
      data: { status: 'active' },
    }),
    db.user.update({
      where: { id: user.id },
      data: {
        membershipTier: payment.subscription.plan.tier,
        membershipExpires: payment.subscription.currentPeriodEnd,
      },
    }),
  ])
  return NextResponse.json({
    ok: true,
    tier: payment.subscription.plan.tier,
    expires: payment.subscription.currentPeriodEnd,
  })
}
