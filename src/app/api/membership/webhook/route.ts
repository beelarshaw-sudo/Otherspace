/**
 * POST /api/membership/webhook
 * Webhook receiver. In production, verify provider signature.
 * Sandbox: accepts { providerPaymentId, event: 'payment_succeeded' | 'payment_failed' }
 *
 * SECURITY: This is the ONLY endpoint that should activate a subscription
 * in production. Replace the body parsing with provider signature verification.
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  // In production:
  //   const sig = req.headers.get('stripe-signature')
  //   const event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET)
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  const providerPaymentId = String(body.providerPaymentId ?? '')
  const event = String(body.event ?? '')
  if (!providerPaymentId) return NextResponse.json({ error: 'missing id' }, { status: 400 })
  const payment = await db.payment.findUnique({
    where: { providerPaymentId },
    include: { subscription: { include: { plan: true } } },
  })
  if (!payment) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (event === 'payment_succeeded') {
    await db.$transaction([
      db.payment.update({ where: { id: payment.id }, data: { status: 'succeeded' } }),
      db.subscription.update({ where: { id: payment.subscriptionId }, data: { status: 'active' } }),
      db.user.update({
        where: { id: payment.userId },
        data: {
          membershipTier: payment.subscription.plan.tier,
          membershipExpires: payment.subscription.currentPeriodEnd,
        },
      }),
    ])
  } else if (event === 'payment_failed') {
    await db.payment.update({ where: { id: payment.id }, data: { status: 'failed' } })
    await db.subscription.update({ where: { id: payment.subscriptionId }, data: { status: 'past_due' } })
  }
  return NextResponse.json({ received: true })
}
