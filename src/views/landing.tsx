'use client'

import { useEffect, useState, Suspense, lazy } from 'react'
import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Logo } from './components/logo'
import {
  Globe, MessageSquare, Users, Shield, Sparkles, ArrowRight,
  Hash, Activity,
} from 'lucide-react'

// Lazy-load the Connection Sphere (3D is heavy, only loaded on homepage)
const ConnectionSphere = lazy(() =>
  import('./components/connection-sphere').then((m) => ({ default: m.ConnectionSphere }))
)

interface PublicStats {
  online: number
  activeCommunities: number
  totalMembers: number
  recentRooms: { id: string; name: string; description: string; category: string; isOfficial: boolean; memberCount: number }[]
}

const CATEGORIES = [
  { name: 'General Conversations', desc: 'Everyday talk, introductions, and casual meetups.', icon: Hash, color: '#9BC9EB' },
  { name: 'Philosophy & Ideas', desc: 'Deep discussions about life, thought, and meaning.', icon: Sparkles, color: '#B9A78D' },
  { name: 'Science & Technology', desc: 'Tech news, science, programming, and the future.', icon: Globe, color: '#9BC9EB' },
  { name: 'Relationships', desc: 'Talk about human connection, love, and friendship.', icon: Users, color: '#B9A78D' },
  { name: 'Entertainment', desc: 'Music, film, gaming, and pop culture.', icon: MessageSquare, color: '#9BC9EB' },
  { name: 'Culture & Languages', desc: 'Practice languages and explore world cultures.', icon: Globe, color: '#B9A78D' },
  { name: 'Gaming', desc: 'From indie gems to AAA — all gamers welcome.', icon: MessageSquare, color: '#9BC9EB' },
  { name: 'Random Discussions', desc: 'Anything goes. Late-night thoughts and curiosities.', icon: Hash, color: '#B9A78D' },
]

const STEPS = [
  { n: '01', title: 'Discover a conversation', desc: 'Browse the Global Lounge or explore topic-based rooms.' },
  { n: '02', title: 'Choose your nickname', desc: 'Pick an anonymous identity. No email, no registration.' },
  { n: '03', title: 'Connect with the world', desc: 'Send messages, meet strangers, exchange perspectives.' },
]

export function LandingView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [stats, setStats] = useState<PublicStats | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    fetch('/api/public/stats')
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {})
  }, [])

  // Check reduced motion preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReducedMotion(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-40 os-glass-strong border-b border-[rgba(155,201,235,0.06)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />
          <nav className="hidden md:flex items-center gap-1 text-sm">
            <button onClick={() => navigate({ name: 'explore' })} className="px-3 py-2 rounded-md text-[#8D98A8] hover:text-[#D3D8E0] hover:bg-white/[0.03] transition">{t('nav.explore')}</button>
            <button onClick={() => navigate({ name: 'rooms' })} className="px-3 py-2 rounded-md text-[#8D98A8] hover:text-[#D3D8E0] hover:bg-white/[0.03] transition">{t('nav.rooms')}</button>
            <button onClick={() => navigate({ name: 'pricing' })} className="px-3 py-2 rounded-md text-[#8D98A8] hover:text-[#D3D8E0] hover:bg-white/[0.03] transition">Pricing</button>
            <button onClick={() => navigate({ name: 'about' })} className="px-3 py-2 rounded-md text-[#8D98A8] hover:text-[#D3D8E0] hover:bg-white/[0.03] transition">About</button>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-[#8D98A8] hover:text-[#D3D8E0]"
              onClick={() => navigate({ name: 'explore' })}
            >
              Explore Communities
            </Button>
            <Button
              size="sm"
              className="bg-[#9BC9EB] text-[#090B0F] hover:bg-[#9BC9EB]/90 font-medium"
              onClick={() => navigate({ name: 'enter' })}
            >
              Enter OTHERSPACE
            </Button>
          </div>
        </div>
      </header>

      {/* === SECTION 1: Cinematic Hero === */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-12 pb-20 sm:pt-16 sm:pb-28 overflow-hidden min-h-[88vh] flex items-center">
        {/* Connection Sphere — background 3D centerpiece */}
        <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none">
          <div className="w-[600px] h-[600px] sm:w-[800px] sm:h-[800px] opacity-70 pointer-events-auto">
            <Suspense fallback={
              <div className="w-full h-full rounded-full" style={{
                background: 'radial-gradient(circle, rgba(155,201,235,0.06) 0%, transparent 70%)',
              }} />
            }>
              <ConnectionSphere reducedMotion={reducedMotion} />
            </Suspense>
          </div>
        </div>

        {/* Hero content */}
        <div className="relative z-10 max-w-5xl mx-auto text-center w-full">
          {/* Activity indicator */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full os-glass text-xs text-[#8D98A8] mb-8 os-reveal">
            <span className="os-presence-dot" />
            {stats && stats.online > 0 ? (
              <span>
                <span className="text-[#D3D8E0] font-medium">{stats.online}</span> people connecting now
              </span>
            ) : (
              <span>A quiet universe, waiting for you</span>
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight os-reveal" style={{ animationDelay: '100ms' }}>
            <span className="os-gradient-text">A world of people.</span>
            <br />
            <span className="text-[#D3D8E0]">Beyond borders.</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[#8D98A8] max-w-xl mx-auto leading-relaxed os-reveal" style={{ animationDelay: '200ms' }}>
            Meet strangers, exchange perspectives, and discover conversations beyond your everyday world.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 os-reveal" style={{ animationDelay: '300ms' }}>
            <Button
              size="lg"
              className="bg-[#9BC9EB] text-[#090B0F] hover:bg-[#9BC9EB]/90 font-semibold px-8 h-12 text-base group"
              onClick={() => navigate({ name: 'enter' })}
            >
              Enter OTHERSPACE
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1 os-flip" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-[rgba(155,201,235,0.15)] text-[#D3D8E0] hover:bg-white/[0.03] hover:text-white h-12 px-6 text-base"
              onClick={() => navigate({ name: 'explore' })}
            >
              Explore Communities
            </Button>
          </div>

          {/* Stats strip */}
          <div className="mt-16 grid grid-cols-3 gap-4 sm:gap-8 max-w-xl mx-auto os-reveal" style={{ animationDelay: '400ms' }}>
            <Stat label="Online now" value={stats?.online ?? 0} />
            <Stat label="Communities" value={stats?.activeCommunities ?? 0} />
            <Stat label="Participants" value={stats?.totalMembers ?? 0} />
          </div>
        </div>
      </section>

      {/* === SECTION 2: Discover conversations === */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-[rgba(155,201,235,0.04)]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#D3D8E0]">Discover conversations</h2>
            <p className="text-[#8D98A8] mt-2 max-w-xl mx-auto">Find a room that matches your mood. Every category is open and free.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              return (
                <Card
                  key={cat.name}
                  className="os-glass p-5 os-ring-hover cursor-pointer hover:scale-[1.01] transition-transform group"
                  onClick={() => navigate({ name: 'explore' })}
                >
                  <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3 transition-transform group-hover:scale-110" style={{
                    background: `linear-gradient(135deg, ${cat.color}15, ${cat.color}08)`,
                    border: `1px solid ${cat.color}20`,
                  }}>
                    <Icon className="h-4 w-4" style={{ color: cat.color }} />
                  </div>
                  <h3 className="font-display font-semibold text-[#D3D8E0] text-sm">{cat.name}</h3>
                  <p className="text-xs text-[#8D98A8] mt-1.5 leading-relaxed">{cat.desc}</p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* === SECTION 3: A world of conversations === */}
      {stats?.recentRooms && stats.recentRooms.length > 0 && (
        <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-[rgba(155,201,235,0.04)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#D3D8E0]">A world of conversations</h2>
                <p className="text-[#8D98A8] mt-1">Real rooms. Real activity. Real people.</p>
              </div>
              <Button variant="ghost" size="sm" className="text-[#9BC9EB]" onClick={() => navigate({ name: 'rooms' })}>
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
                      <div className="w-9 h-9 rounded-md flex items-center justify-center" style={{
                        background: 'linear-gradient(135deg, rgba(155,201,235,0.12), rgba(185,167,141,0.06))',
                      }}>
                        <Hash className="h-4 w-4 text-[#9BC9EB]" />
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-[#D3D8E0] text-sm">{r.name}</h3>
                        <p className="text-[11px] text-[#8D98A8] capitalize">{r.category}</p>
                      </div>
                    </div>
                    {r.isOfficial && (
                      <span className="text-[9px] text-[#9BC9EB] px-1.5 py-0.5 rounded bg-[#9BC9EB]/8 border border-[#9BC9EB]/15">OFFICIAL</span>
                    )}
                  </div>
                  <p className="text-xs text-[#8D98A8] mt-3 line-clamp-2">{r.description}</p>
                  <div className="mt-4 flex items-center gap-2 text-[11px] text-[#8D98A8]">
                    <Users className="h-3 w-3" />
                    <span>{r.memberCount} members</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* === SECTION 4: How OTHERSPACE works === */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-[rgba(155,201,235,0.04)]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#D3D8E0]">How OTHERSPACE works</h2>
            <p className="text-[#8D98A8] mt-2">From arrival to conversation in under 30 seconds.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <div className="font-display text-4xl font-bold text-[#9BC9EB]/20 mb-3">{s.n}</div>
                <h3 className="font-display font-semibold text-[#D3D8E0]">{s.title}</h3>
                <p className="text-sm text-[#8D98A8] mt-2 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* === SECTION 5: Global community === */}
      <section className="px-4 sm:px-6 lg:px-8 py-20 border-t border-[rgba(155,201,235,0.04)]">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full os-glass text-xs text-[#8D98A8] mb-6">
            <Activity className="h-3 w-3 text-[#54C99A]" />
            Live platform data
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#D3D8E0]">Global community</h2>
          <p className="text-[#8D98A8] mt-3 max-w-xl mx-auto leading-relaxed">
            OTHERSPACE connects people across continents, languages, and time zones. No borders, just conversations.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-6 max-w-lg mx-auto">
            <Stat label="Online now" value={stats?.online ?? 0} />
            <Stat label="Total rooms" value={stats?.activeCommunities ?? 0} />
            <Stat label="Participants" value={stats?.totalMembers ?? 0} />
          </div>
        </div>
      </section>

      {/* === SECTION 6: Final invitation === */}
      <section className="px-4 sm:px-6 lg:px-8 py-24 border-t border-[rgba(155,201,235,0.04)]">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-display text-3xl sm:text-5xl font-bold os-gradient-text">Step into OTHERSPACE.</h2>
          <p className="text-[#8D98A8] mt-4 text-lg">Pick a nickname. Choose a room. Say hello to someone new.</p>
          <Button
            size="lg"
            className="mt-8 bg-[#9BC9EB] text-[#090B0F] hover:bg-[#9BC9EB]/90 font-semibold px-8 h-12 text-base group"
            onClick={() => navigate({ name: 'enter' })}
          >
            Enter OTHERSPACE
            <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1 os-flip" />
          </Button>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <div className="font-display text-2xl sm:text-3xl font-bold text-[#D3D8E0]">{value.toLocaleString()}</div>
      <div className="text-[11px] text-[#8D98A8] mt-0.5">{label}</div>
    </div>
  )
}
