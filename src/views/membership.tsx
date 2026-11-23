'use client'

import { useEffect, useState } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, MembershipBadge } from './components/badges'
import { Check, Crown, ArrowLeft, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

interface Plan {
  id: string
  tier: string
  name: string
  description: string | null
  priceMonthly: number
  currency: string
  features: string[]
  priceMonthlyDisplay: string
}

const FREE_FEATURES = [
  'Public chatrooms',
  'Private messages',
  'Friend system',
  'Profile customization',
  'Real-time messaging',
]

export function MembershipView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user, updateUser } = useApp()
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [purchasing, setPurchasing] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/membership/plans', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setPlans(d.plans ?? []))
      .catch(() => toast.error('Failed to load plans'))
      .finally(() => setLoading(false))
  }, [])

  const handlePurchase = async (plan: Plan) => {
    if (!user) return
    if (user.membershipTier === plan.tier) {
      toast.error('You are already on this plan.')
      return
    }
    setPurchasing(plan.id)
    try {
      // Step 1: start subscription
      const startRes = await fetch('/api/membership/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id }),
      })
      const startData = await startRes.json()
      if (startData.error) {
        toast.error(startData.error)
        return
      }
      // Step 2: simulate provider confirmation (mock provider in sandbox)
      const confirmRes = await fetch('/api/membership/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerPaymentId: startData.providerPaymentId }),
      })
      const confirmData = await confirmRes.json()
      if (confirmData.error) {
        toast.error(confirmData.error)
        return
      }
      // Update user state
      updateUser({ membershipTier: confirmData.tier as any, membershipExpires: confirmData.expires } as any)
      toast.success(`Welcome to ${plan.name}! Your membership is now active.`)
    } catch {
      toast.error('Payment failed. Please try again.')
    } finally {
      setPurchasing(null)
    }
  }

  const sortedPlans = [...plans].sort((a, b) => a.priceMonthly - b.priceMonthly)

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-9 w-9 text-[#919BB0]" onClick={() => navigate({ name: 'chat' })}>
            <ArrowLeft className="h-4 w-4 os-flip" />
          </Button>
          <h1 className="text-base font-semibold text-white">{t('premium.title')}</h1>
        </div>
      </header>

      <ScrollArea className="flex-1 os-scroll">
        <div className="max-w-5xl mx-auto p-4 space-y-6">
          {/* Current plan banner */}
          {user && (
            <Card className={cn(
              'p-5 os-glass os-ring-hover',
              user.membershipTier === 'free' ? 'border-white/10' :
              user.membershipTier === 'plus' ? 'border-[#8B7CFF]/30' : 'border-[#F4B85B]/30',
            )}>
              <div className="flex items-center gap-4">
                <Avatar nickname={user.nickname} url={user.avatarUrl} size={56} tier={user.membershipTier} frame={user.avatarFrame} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#919BB0] uppercase tracking-wider">{t('premium.current')}</div>
                  <div className="text-lg font-bold text-white flex items-center gap-2 capitalize">
                    {user.membershipTier === 'free' ? t('premium.free') :
                     user.membershipTier === 'plus' ? t('premium.plus') : t('premium.supporter')}
                    <MembershipBadge tier={user.membershipTier} />
                  </div>
                  <p className="text-xs text-[#919BB0] mt-1">
                    {user.membershipTier === 'free'
                      ? 'You are on the free plan. Core platform is always free — upgrade for premium perks.'
                      : `Thanks for supporting OTHERSPACE. Your subscription is active.`}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Plans grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Free card */}
            <Card className="os-glass p-5 flex flex-col">
              <div className="flex-1">
                <div className="text-xs uppercase tracking-wider text-[#5C6478] mb-1">{t('premium.free')}</div>
                <div className="text-3xl font-bold text-white">$0<span className="text-sm text-[#919BB0] font-normal">{t('premium.per.month')}</span></div>
                <p className="text-xs text-[#919BB0] mt-2">The full OTHERSPACE experience.</p>
                <ul className="mt-4 space-y-2">
                  {FREE_FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-[#F3F5FA]">
                      <Check className="h-3.5 w-3.5 text-[#35C98B] mt-0.5 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                variant="outline"
                disabled={user?.membershipTier === 'free'}
                onClick={() => user && handlePurchase({ id: 'free', tier: 'free', name: 'Free', priceMonthly: 0, currency: 'USD', features: [], priceMonthlyDisplay: '$0', description: '' })}
                className="mt-5 border-white/10 text-white hover:bg-white/5"
              >
                {user?.membershipTier === 'free' ? 'Current plan' : 'Downgrade'}
              </Button>
            </Card>

            {loading ? (
              <Card className="os-glass p-5 col-span-2 flex items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#919BB0]" />
              </Card>
            ) : sortedPlans.map((plan, idx) => {
              const isCurrent = user?.membershipTier === plan.tier
              const isPopular = plan.tier === 'plus'
              return (
                <Card
                  key={plan.id}
                  className={cn(
                    'p-5 flex flex-col relative',
                    plan.tier === 'supporter' ? 'os-glass border-[#F4B85B]/30' : 'os-glass border-[#8B7CFF]/30',
                    isPopular && 'md:scale-105 md:shadow-xl md:shadow-[#8B7CFF]/10',
                  )}
                >
                  {isPopular && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12]">
                      POPULAR
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="text-xs uppercase tracking-wider text-[#5C6478] mb-1 flex items-center gap-1.5">
                      {plan.tier === 'supporter' ? <Crown className="h-3 w-3 text-[#F4B85B]" /> : <Sparkles className="h-3 w-3 text-[#8B7CFF]" />}
                      {plan.name}
                    </div>
                    <div className="text-3xl font-bold text-white">
                      {plan.priceMonthlyDisplay}<span className="text-sm text-[#919BB0] font-normal">{t('premium.per.month')}</span>
                    </div>
                    {plan.description && <p className="text-xs text-[#919BB0] mt-2">{plan.description}</p>}
                    <ul className="mt-4 space-y-2">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-[#F3F5FA]">
                          <Check className={cn('h-3.5 w-3.5 mt-0.5 shrink-0', plan.tier === 'supporter' ? 'text-[#F4B85B]' : 'text-[#43D9FF]')} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Button
                    disabled={isCurrent || purchasing === plan.id}
                    onClick={() => handlePurchase(plan)}
                    className={cn(
                      'mt-5 font-semibold',
                      plan.tier === 'supporter'
                        ? 'bg-gradient-to-r from-[#F4B85B] to-[#FF647C] text-[#080B12] hover:opacity-90'
                        : 'bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90',
                    )}
                  >
                    {purchasing === plan.id ? (
                      <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing...</>
                    ) : isCurrent ? (
                      'Current plan'
                    ) : (
                      t('premium.upgrade')
                    )}
                  </Button>
                </Card>
              )
            })}
          </div>

          <Card className="os-glass p-5">
            <h3 className="text-sm font-semibold text-white mb-2">Payment & billing</h3>
            <p className="text-xs text-[#919BB0] leading-relaxed">
              In production, clicking <strong>Upgrade</strong> redirects to a secure checkout hosted by our payment provider.
              In this sandbox, payment is simulated and your membership is activated immediately for demonstration purposes.
              All plans renew monthly. Cancel anytime from your account settings. Prices are shown in USD; local taxes may apply.
            </p>
          </Card>
        </div>
      </ScrollArea>
    </div>
  )
}
