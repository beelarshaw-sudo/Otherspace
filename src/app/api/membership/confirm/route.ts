/**
 * POST /api/membership/confirm
 *
 * SANDBOX ONLY: simulates the provider webhook for local testing.
 *
 * SECURITY: This endpoint is disabled in production (NODE_ENV === 'production').
 * In production, subscriptions are activated ONLY via the signed webhook at
 * /api/membership/webhook.
 *
 * Sandbox body: { providerPaymentId, secret? }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import crypto from 'crypto'

export async function POST(req: NextRequest) {
  // SECURITY: hard block in production
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'This endpoint is sandbox-only. Use the signed webhook in production.' },
      { status: 404 },
    )
  }

  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session

  // Sandbox secret check
  const webhookSecret = process.env.OS_PAYMENT_WEBHOOK_SECRET
  if (webhookSecret) {
    let body: any
    try { body = await req.json() } catch { body = {} }
    const provided = Buffer.from(String(body.secret ?? ''))
    const expected = Buffer.from(webhookSecret)
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      return NextResponse.json({ error: 'Invalid sandbox secret' }, { status: 401 })
    }
  }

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

  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { status: 'succeeded' } }),
    db.subscription.update({ where: { id: payment.subscriptionId }, data: { status: 'active' } }),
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
