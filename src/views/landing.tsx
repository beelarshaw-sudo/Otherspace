'use client'

import { useEffect, useState } from 'react'
import { useRouter } from '@/lib/router'
import { Logo } from './components/logo'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Avatar } from './components/badges'
import { Globe, MessageSquare, Users, Shield, Sparkles, Zap, Heart, Globe2, ArrowRight } from 'lucide-react'

interface PublicStats {
  online: number
  activeCommunities: number
  totalMembers: number
  recentRooms: { id: string; name: string; description: string; category: string; isOfficial: boolean; memberCount: number }[]
}

const FEATURES = [
  { icon: Globe, title: 'Global by default', desc: 'Meet people from every corner of the world. No borders, just conversations.', route: { name: 'explore' } as const },
  { icon: MessageSquare, title: 'Real-time chat', desc: 'Lightning-fast public rooms and private messages powered by a real-time gateway.', route: { name: 'enter' } as const },
  { icon: Users, title: 'Anonymous identity', desc: 'Pick a nickname and step in. No email, no phone, no friction.', route: { name: 'enter' } as const },
  { icon: Shield, title: 'Safety first', desc: 'Moderation infrastructure, blocking, reporting, and graduated enforcement.', route: { name: 'safety' } as const },
  { icon: Sparkles, title: 'Premium optionals', desc: 'Reserved nicknames, premium themes, and exclusive cosmetics for supporters.', route: { name: 'pricing' } as const },
  { icon: Heart, title: 'Community-driven', desc: 'Public chatrooms curated by category. Discover your people.', route: { name: 'rooms' } as const },
]

const STEPS = [
  { n: 1, title: 'Pick a nickname', desc: 'Choose who you want to be today. Generate a random one if you like.' },
  { n: 2, title: 'Enter a room', desc: 'Join the Global Lounge or explore ten curated public communities.' },
  { n: 3, title: 'Start talking', desc: 'Send messages, react, reply, and meet people in real time.' },
  { n: 4, title: 'Make it yours', desc: 'Build a profile, add friends, customize your experience.' },
]

export function LandingView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [stats, setStats] = useState<PublicStats | null>(null)

  useEffect(() => {
    fetch('/api/public/stats')
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {})
  }, [])

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-30 os-glass-strong border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />
          <nav className="hidden md:flex items-center gap-1 text-sm">
            <button onClick={() => navigate({ name: 'explore' })} className="px-3 py-2 rounded-md text-[#919BB0] hover:text-white hover:bg-white/5 transition">{t('nav.explore')}</button>
            <button onClick={() => navigate({ name: 'rooms' })} className="px-3 py-2 rounded-md text-[#919BB0] hover:text-white hover:bg-white/5 transition">{t('nav.rooms')}</button>
            <button onClick={() => navigate({ name: 'pricing' })} className="px-3 py-2 rounded-md text-[#919BB0] hover:text-white hover:bg-white/5 transition">{t('footer.pricing')}</button>
            <button onClick={() => navigate({ name: 'about' })} className="px-3 py-2 rounded-md text-[#919BB0] hover:text-white hover:bg-white/5 transition">{t('footer.about')}</button>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-[#919BB0] hover:text-white"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.explore')}
            </Button>
            <Button
              size="sm"
              className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-medium"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-16 pb-24 sm:pt-24 sm:pb-32 overflow-hidden">
        <div className="max-w-5xl mx-auto text-center relative z-10">
          {/* Activity indicator */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full os-glass text-xs text-[#919BB0] mb-8">
            <span className="os-presence-dot" />
            {stats && stats.online > 0 ? (
              <span>
                <span className="text-white font-medium">{stats.online}</span> {t('hero.activity')}
              </span>
            ) : (
              <span>{t('chat.welcome')}</span>
            )}
          </div>

          <h1 className="text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight">
            <span className="os-gradient-text">OTHERSPACE</span>
          </h1>

          <p className="mt-6 text-xl sm:text-2xl text-white font-medium tracking-tight">
            {t('brand.tagline')}
          </p>

          <p className="mt-4 text-base sm:text-lg text-[#919BB0] max-w-2xl mx-auto leading-relaxed">
            {t('hero.subtitle')}
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold px-8 h-12 text-base group"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1 os-flip" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white/10 text-white hover:bg-white/5 hover:text-white h-12 px-6 text-base"
              onClick={() => navigate({ name: 'explore' })}
            >
              {t('hero.cta.explore')}
            </Button>
          </div>

          {/* Stats strip */}
          <div className="mt-16 grid grid-cols-3 gap-4 sm:gap-8 max-w-2xl mx-auto">
            <Stat label={t('hero.activity')} value={stats?.online ?? 0} />
            <Stat label={t('hero.rooms')} value={stats?.activeCommunities ?? 0} />
            <Stat label={t('admin.registered')} value={stats?.totalMembers ?? 0} />
          </div>
        </div>

        {/* Animated globe */}
        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-[800px] h-[800px] opacity-30 pointer-events-none hidden lg:block">
          <div className="os-globe os-rotate-slow" />
        </div>
      </section>

      {/* Rooms preview */}
      {stats?.recentRooms && stats.recentRooms.length > 0 && (
        <section className="px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">Active communities</h2>
                <p className="text-[#919BB0] mt-1">Real rooms. Real conversations. Real activity.</p>
              </div>
              <Button variant="ghost" size="sm" className="text-[#43D9FF]" onClick={() => navigate({ name: 'rooms' })}>
                View all <ArrowRight className="ml-1 h-3 w-3 os-flip" />
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stats.recentRooms.map((r) => (
                <Card
                  key={r.id}
                  className="os-glass os-ring-hover cursor-pointer p-5 hover:scale-[1.01] transition-transform"
                  onClick={() => navigate({ name: 'enter' })}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] flex items-center justify-center">
                        <Globe2 className="h-5 w-5 text-[#080B12]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{r.name}</h3>
                        <p className="text-xs text-[#919BB0] capitalize">{r.category}</p>
                      </div>
                    </div>
                    {r.isOfficial && (
                      <span className="text-[10px] text-[#43D9FF] px-2 py-0.5 rounded bg-[#43D9FF]/10 border border-[#43D9FF]/20">OFFICIAL</span>
                    )}
                  </div>
                  <p className="text-sm text-[#919BB0] mt-3 line-clamp-2">{r.description}</p>
                  <div className="mt-4 flex items-center gap-2 text-xs text-[#919BB0]">
                    <Users className="h-3 w-3" />
                    <span>{r.memberCount} members</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Built for global conversation</h2>
            <p className="text-[#919BB0] mt-2 max-w-2xl mx-auto">Every feature is designed to make the world feel smaller — and safer.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <Card
                  key={f.title}
                  className="os-glass p-6 os-ring-hover cursor-pointer hover:scale-[1.02] transition-transform group"
                  onClick={() => navigate(f.route)}
                >
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-white/5 flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
                    <Icon className="h-5 w-5 text-[#43D9FF]" />
                  </div>
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    {f.title}
                    <ArrowRight className="h-3 w-3 text-[#43D9FF]/0 group-hover:text-[#43D9FF] transition os-flip" />
                  </h3>
                  <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">{f.desc}</p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-white/5">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">How it works</h2>
            <p className="text-[#919BB0] mt-2">From zero to conversation in under 30 seconds.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <div className="text-5xl font-bold os-gradient-text opacity-30">{s.n}</div>
                <h3 className="font-semibold text-white mt-2">{s.title}</h3>
                <p className="text-sm text-[#919BB0] mt-2">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Premium preview */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-white/5">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-[#8B7CFF]/30 text-xs text-[#43D9FF] mb-4">
            <Zap className="h-3 w-3" /> Optional premium
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">OTHERSPACE PLUS</h2>
          <p className="text-[#919BB0] mt-3 max-w-2xl mx-auto">
            Keep the platform free for everyone. Power it with optional premium memberships — reserved nicknames, premium themes, ad-free experience, and exclusive cosmetics.
          </p>
          <Button
            variant="outline"
            size="lg"
            className="mt-6 border-[#8B7CFF]/40 text-white hover:bg-[#8B7CFF]/10 h-12 px-6"
            onClick={() => navigate({ name: 'pricing' })}
          >
            See plans <ArrowRight className="ml-2 h-4 w-4 os-flip" />
          </Button>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 sm:px-6 lg:px-8 py-24 border-t border-white/5">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-5xl font-bold os-gradient-text">The world is closer than you think.</h2>
          <p className="text-[#919BB0] mt-4 text-lg">Pick a nickname. Step in. Say hello.</p>
          <Button
            size="lg"
            className="mt-8 bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold px-8 h-12 text-base"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
          </Button>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <div className="text-3xl sm:text-4xl font-bold os-gradient-text">{value.toLocaleString()}</div>
      <div className="text-xs sm:text-sm text-[#919BB0] mt-1">{label}</div>
    </div>
  )
}
