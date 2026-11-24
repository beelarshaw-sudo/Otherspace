/**
 * POST /api/membership/webhook
 *
 * Receives payment events from the payment provider.
 *
 * SECURITY: In production, this endpoint MUST verify the provider's signature
 * (e.g. Stripe-Signature header) using WEBHOOK_SECRET. Without verification,
 * anyone could forge a webhook and activate free premium.
 *
 * Sandbox mode (NODE_ENV !== 'production'): accepts unsigned payloads with
 * a shared secret in the OS_PAYMENT_WEBHOOK_SECRET env var. This is only for
 * local testing and is explicitly logged.
 *
 * Body (sandbox): { providerPaymentId, event, secret? }
 * Body (production): raw body verified via provider SDK
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import crypto from 'crypto'

export async function POST(req: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production'

  // PRODUCTION: verify provider signature
  if (isProd) {
    // --- Stripe example (uncomment when integrating) ---
    // const sig = req.headers.get('stripe-signature')
    // const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
    // if (!sig || !webhookSecret) {
    //   return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 })
    // }
    // const rawBody = await req.text()
    // let event
    // try {
    //   event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret)
    // } catch (err) {
    //   return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    // }
    // const paymentId = event.data.object.id
    // ...handle event.type...
    return NextResponse.json(
      { error: 'Webhook provider not configured. Set STRIPE_WEBHOOK_SECRET and implement signature verification.' },
      { status: 501 },
    )
  }

  // SANDBOX: verify shared secret
  const webhookSecret = process.env.OS_PAYMENT_WEBHOOK_SECRET
  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'Webhook secret not configured. Set OS_PAYMENT_WEBHOOK_SECRET for sandbox testing.' },
      { status: 500 },
    )
  }

  let body: any
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const providedSecret = String(body.secret ?? '')
  const expectedSecret = webhookSecret
  // Constant-time comparison
  const provided = Buffer.from(providedSecret)
  const expected = Buffer.from(expectedSecret)
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 })
  }

  const providerPaymentId = String(body.providerPaymentId ?? '')
  const event = String(body.event ?? '')
  if (!providerPaymentId) {
    return NextResponse.json({ error: 'Missing providerPaymentId' }, { status: 400 })
  }

  const payment = await db.payment.findUnique({
    where: { providerPaymentId },
    include: { subscription: { include: { plan: true } } },
  })
  if (!payment) {
    // Return 200 to avoid disclosing existence
    return NextResponse.json({ received: true })
  }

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
