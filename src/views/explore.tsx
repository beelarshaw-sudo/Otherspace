'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, Hash, Users, MessageSquare, ArrowRight, Compass, Sparkles, Globe2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Room {
  id: string
  slug: string
  name: string
  description: string | null
  category: string
  isOfficial: boolean
  memberCount: number
  messageCount: number
}

export function ExploreView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')

  useEffect(() => {
    fetch('/api/rooms?sort=popular', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setRooms(d.rooms ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const categories = useMemo(() => {
    const set = new Set<string>()
    rooms.forEach((r) => set.add(r.category))
    return ['all', ...Array.from(set)]
  }, [rooms])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rooms.filter((r) => {
      if (category !== 'all' && r.category !== category) return false
      if (q && !r.name.toLowerCase().includes(q) && !(r.description ?? '').toLowerCase().includes(q)) return false
      return true
    })
  }, [rooms, query, category])

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-30 os-glass-strong border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate({ name: 'landing' })} className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-[#080B12]" />
            </div>
            <span className="text-lg font-semibold tracking-[0.18em] os-gradient-text">OTHERSPACE</span>
          </button>
          <Button
            size="sm"
            className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-medium"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 sm:px-6 lg:px-8 pt-12 pb-8 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full os-glass text-xs text-[#919BB0] mb-6">
            <Compass className="h-3 w-3 text-[#43D9FF]" />
            Discover communities
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight os-gradient-text">Find your corner of OTHERSPACE.</h1>
          <p className="mt-4 text-lg text-[#919BB0]">Browse public chatrooms. Search by name or filter by category to find where you belong.</p>
          <div className="mt-6 max-w-xl mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6478]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('rooms.search')}
              className="pl-11 h-12 text-base bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478] focus-visible:border-[#8B7CFF]"
            />
          </div>
        </div>
      </section>

      {/* Category chips */}
      <section className="px-4 sm:px-6 lg:px-8 pb-4">
        <div className="max-w-7xl mx-auto flex flex-wrap gap-2 justify-center">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium capitalize transition border',
                category === c
                  ? 'bg-gradient-to-r from-[#8B7CFF]/20 to-[#43D9FF]/20 border-[#8B7CFF]/40 text-white'
                  : 'bg-[#0B0F18] border-white/5 text-[#919BB0] hover:text-white hover:border-white/20',
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* Room grid */}
      <section className="px-4 sm:px-6 lg:px-8 pb-12 flex-1">
        <div className="max-w-7xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1,2,3,4,5,6].map((i) => (
                <Card key={i} className="os-glass p-5 h-40">
                  <div className="os-shimmer w-full h-full rounded" />
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-[#919BB0]">{t('rooms.empty')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((r) => (
                <Card
                  key={r.id}
                  className="os-glass p-5 os-ring-hover cursor-pointer hover:scale-[1.01] transition-transform"
                  onClick={() => navigate({ name: 'chat', roomId: r.id })}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] flex items-center justify-center shrink-0">
                        <Hash className="h-5 w-5 text-[#080B12]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-white truncate">{r.name}</h3>
                        <p className="text-xs text-[#919BB0] capitalize">{r.category}</p>
                      </div>
                    </div>
                    {r.isOfficial && (
                      <span className="text-[10px] text-[#43D9FF] px-1.5 py-0.5 rounded bg-[#43D9FF]/10 border border-[#43D9FF]/20 shrink-0">OFFICIAL</span>
                    )}
                  </div>
                  <p className="text-sm text-[#919BB0] line-clamp-2 min-h-[2.5rem]">{r.description ?? 'No description'}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-[#919BB0]">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {r.memberCount}</span>
                      <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {r.messageCount}</span>
                    </div>
                    <span className="text-[#43D9FF] flex items-center gap-1">
                      Join <ArrowRight className="h-3 w-3 os-flip" />
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
        <div className="max-w-3xl mx-auto text-center">
          <Globe2 className="h-10 w-10 mx-auto text-[#43D9FF] mb-3" />
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Ready to join the conversation?</h2>
          <p className="text-[#919BB0] mt-2">Pick a nickname and step in. No registration required.</p>
          <Button
            size="lg"
            className="mt-6 bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold px-8 h-12 text-base"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
          </Button>
        </div>
      </section>
    </div>
  )
}
