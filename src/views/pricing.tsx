'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from './components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Check, ArrowRight, Globe, MessageSquare, Users, Shield, Sparkles, Heart, Crown, Zap } from 'lucide-react'

const FREE_FEATURES = [
  'Public chatrooms with real-time messaging',
  'Private one-to-one messages',
  'Friend system & notifications',
  'Custom profile & avatar',
  'Blocking & reporting tools',
  'Up to 10 supported languages',
]

const PLUS_FEATURES = [
  'Everything in Free',
  'Reserved nickname (yours, permanently)',
  'Premium profile themes',
  'Premium avatar frames',
  'PLUS membership badge',
  'Ad-free experience',
]

const SUPPORTER_FEATURES = [
  'Everything in PLUS',
  'SUPPORTER badge with gold gradient',
  'Exclusive cosmetic collections',
  'Additional profile customization',
  'Early access to new features',
  'Priority support',
]

export function PricingView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 os-glass-strong border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate({ name: 'landing' })}>
            <Logo />
          </button>
          <Button
            size="sm"
            className="bg-gradient-to-r [#9BC9EB] text-[#090B0F] hover:opacity-90 font-medium"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
            <ArrowRight className="ml-1 h-3.5 w-3.5 os-flip" />
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 sm:px-6 lg:px-8 pt-16 pb-12 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#9BC9EB]/20 to-[#9BC9EB]/20 border border-[#9BC9EB]/30 text-xs text-[#9BC9EB] mb-6">
            <Zap className="h-3 w-3" /> Optional premium
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
            <span className="os-gradient-text">Simple, optional premium.</span>
          </h1>
          <p className="mt-4 text-lg text-[#8D98A8] max-w-xl mx-auto">
            The core platform is always free for everyone. Premium memberships power development and unlock cosmetic perks.
          </p>
        </div>
      </section>

      {/* Plans */}
      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Free */}
          <Card className="os-glass p-6 flex flex-col os-ring-hover">
            <div className="flex-1">
              <div className="text-xs uppercase tracking-wider text-[#5C6478] mb-2">{t('premium.free')}</div>
              <div className="text-4xl font-bold text-white">$0<span className="text-sm text-[#8D98A8] font-normal">{t('premium.per.month')}</span></div>
              <p className="text-sm text-[#8D98A8] mt-2">Everything you need to start talking.</p>
              <ul className="mt-5 space-y-2.5">
                {FREE_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-[#D3D8E0]">
                    <Check className="h-4 w-4 text-[#54C99A] mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Button
              variant="outline"
              size="lg"
              className="mt-6 border-white/10 text-white hover:bg-white/5"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
            </Button>
          </Card>

          {/* Plus */}
          <Card className="os-glass p-6 flex flex-col os-ring-hover border-[#9BC9EB]/40 md:scale-105 relative">
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gradient-to-r [#9BC9EB] text-[#090B0F]">
              POPULAR
            </div>
            <div className="flex-1">
              <div className="text-xs uppercase tracking-wider text-[#9BC9EB] mb-2 flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" /> OTHERSPACE PLUS
              </div>
              <div className="text-4xl font-bold text-white">$3.99<span className="text-sm text-[#8D98A8] font-normal">{t('premium.per.month')}</span></div>
              <p className="text-sm text-[#8D98A8] mt-2">Reserve your identity and look the part.</p>
              <ul className="mt-5 space-y-2.5">
                {PLUS_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-[#D3D8E0]">
                    <Check className="h-4 w-4 text-[#9BC9EB] mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Button
              size="lg"
              className="mt-6 bg-gradient-to-r [#9BC9EB] text-[#090B0F] hover:opacity-90 font-semibold"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
              <ArrowRight className="ml-1 h-3.5 w-3.5 os-flip" />
            </Button>
          </Card>

          {/* Supporter */}
          <Card className="os-glass p-6 flex flex-col os-ring-hover border-[#B9A78D]/40">
            <div className="flex-1">
              <div className="text-xs uppercase tracking-wider text-[#B9A78D] mb-2 flex items-center gap-1.5">
                <Crown className="h-3 w-3" /> OTHERSPACE SUPPORTER
              </div>
              <div className="text-4xl font-bold text-white">$7.99<span className="text-sm text-[#8D98A8] font-normal">{t('premium.per.month')}</span></div>
              <p className="text-sm text-[#8D98A8] mt-2">Everything in PLUS, plus exclusive cosmetics.</p>
              <ul className="mt-5 space-y-2.5">
                {SUPPORTER_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-[#D3D8E0]">
                    <Check className="h-4 w-4 text-[#B9A78D] mt-0.5 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Button
              size="lg"
              variant="outline"
              className="mt-6 border-[#B9A78D]/40 text-white hover:bg-[#B9A78D]/10"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
              <ArrowRight className="ml-1 h-3.5 w-3.5 os-flip" />
            </Button>
          </Card>
        </div>
      </section>

      {/* Why premium */}
      <section className="px-4 sm:px-6 lg:px-8 py-12 border-t border-white/5">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-white text-center">Why we offer premium</h2>
          <p className="text-[#8D98A8] mt-3 text-center max-w-2xl mx-auto">
            OTHERSPACE is built to stay free for everyone, forever. Premium memberships fund infrastructure, moderation, and new features — without locking essential functionality behind a paywall.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
            <FeatureBlock icon={Globe} title="Global reach" desc="Premium helps us serve users in more regions." />
            <FeatureBlock icon={Shield} title="Better moderation" desc="Support a safer community with more tools." />
            <FeatureBlock icon={MessageSquare} title="Real-time infra" desc="Power the gateway that makes chat instant." />
            <FeatureBlock icon={Heart} title="Independent" desc="Stay ad-free and user-supported." />
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold os-gradient-text">The world is closer than you think.</h2>
          <p className="text-[#8D98A8] mt-3 text-lg">Free to enter. Free to stay. Optional premium whenever you want more.</p>
          <Button
            size="lg"
            className="mt-6 bg-gradient-to-r [#9BC9EB] text-[#090B0F] hover:opacity-90 font-semibold px-8 h-12 text-base"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
          </Button>
        </div>
      </section>
    </div>
  )
}

function FeatureBlock({ icon: Icon, title, desc }: { icon: React.ComponentType<{ className?: string }>; title: string; desc: string }) {
  return (
    <Card className="os-glass p-5 os-ring-hover">
      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#9BC9EB]/20 to-[#9BC9EB]/20 border border-white/5 flex items-center justify-center mb-3">
        <Icon className="h-4 w-4 text-[#9BC9EB]" />
      </div>
      <h3 className="font-semibold text-white text-sm">{title}</h3>
      <p className="text-xs text-[#8D98A8] mt-1 leading-relaxed">{desc}</p>
    </Card>
  )
}
