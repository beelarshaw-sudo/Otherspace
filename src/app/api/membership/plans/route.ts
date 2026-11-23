/**
 * GET /api/membership/plans — list membership plans
 * POST /api/membership/plans — start a subscription (mock provider)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import crypto from 'crypto'

export async function GET() {
  const plans = await db.membershipPlan.findMany({
    where: { active: true },
    orderBy: { priceMonthly: 'asc' },
  })
  if (plans.length === 0) {
    const defaults = [
      {
        tier: 'plus',
        name: 'OTHERSPACE PLUS',
        description: 'Reserved nickname, premium themes, ad-free.',
        priceMonthly: 399,
        features: JSON.stringify(['Reserved nickname','Premium themes','Avatar frames','Premium badge','Ad-free experience']),
      },
      {
        tier: 'supporter',
        name: 'OTHERSPACE SUPPORTER',
        description: 'Everything in Plus + exclusive cosmetics.',
        priceMonthly: 799,
        features: JSON.stringify(['Everything in PLUS','Supporter badge','Exclusive cosmetic collections','Additional profile customization']),
      },
    ]
    const created = await db.$transaction(
      defaults.map((d) => db.membershipPlan.create({ data: d }))
    )
    return NextResponse.json({
      plans: created.map((p) => ({
        ...p,
        features: JSON.parse(p.features ?? '[]'),
        priceMonthlyDisplay: `$${(p.priceMonthly / 100).toFixed(2)}`,
      })),
    })
  }
  return NextResponse.json({
    plans: plans.map((p) => ({
      ...p,
      features: JSON.parse(p.features ?? '[]'),
      priceMonthlyDisplay: `$${(p.priceMonthly / 100).toFixed(2)}`,
    })),
  })
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { user } = session
  let body: any
  try { body = await req.json() } catch { body = {} }
  const planId = String(body.planId ?? '')
  const plan = await db.membershipPlan.findUnique({ where: { id: planId } })
  if (!plan || !plan.active) return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
  await db.subscription.updateMany({
    where: { userId: user.id, status: 'active' },
    data: { status: 'canceled', canceledAt: new Date() },
  })
  const now = new Date()
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const providerSubId = 'mock_' + crypto.randomBytes(8).toString('hex')
  const subscription = await db.subscription.create({
    data: {
      userId: user.id,
      planId: plan.id,
      status: 'trialing',
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      provider: 'mock',
      providerSubId,
    },
  })
  const payment = await db.payment.create({
    data: {
      subscriptionId: subscription.id,
      userId: user.id,
      amount: plan.priceMonthly,
      currency: plan.currency,
      status: 'pending',
      provider: 'mock',
      providerPaymentId: 'mock_pay_' + crypto.randomBytes(8).toString('hex'),
    },
  })
  return NextResponse.json({
    subscriptionId: subscription.id,
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    clientSecret: payment.providerPaymentId,
    amount: plan.priceMonthly,
    currency: plan.currency,
  })
}
