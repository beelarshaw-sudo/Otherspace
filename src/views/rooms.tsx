'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Search, Hash, Users, MessageSquare, ArrowRight, Flame, TrendingUp, Clock, List } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

interface Room {
  id: string
  slug: string
  name: string
  description: string | null
  category: string
  isOfficial: boolean
  memberCount: number
  messageCount: number
  createdAt?: string
  updatedAt?: string
}

type SortMode = 'recent' | 'popular' | 'trending'

export function RoomsView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('recent')

  useEffect(() => {
    const sortParam = sort === 'popular' ? 'popular' : sort === 'trending' ? 'popular' : 'recent'
    fetch(`/api/rooms?sort=${sortParam}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setRooms(d.rooms ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sort])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = rooms
    if (q) {
      list = list.filter((r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q),
      )
    }
    if (sort === 'trending') {
      // Trending: high activity in recent period — approximate via message/member ratio
      list = [...list].sort((a, b) => {
        const scoreA = a.messageCount / Math.max(1, a.memberCount)
        const scoreB = b.messageCount / Math.max(1, b.memberCount)
        return scoreB - scoreA
      })
    }
    return list
  }, [rooms, query, sort])

  const sortOptions: { id: SortMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'recent', label: t('rooms.filter.recent'), icon: Clock },
    { id: 'popular', label: t('rooms.filter.popular'), icon: Users },
    { id: 'trending', label: t('rooms.filter.trending'), icon: TrendingUp },
  ]

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-30 os-glass-strong border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate({ name: 'landing' })} className="flex items-center gap-2 text-sm text-[#919BB0] hover:text-white transition">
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
      <section className="px-4 sm:px-6 lg:px-8 pt-12 pb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <Hash className="h-7 w-7 text-[#43D9FF]" />
            <h1 className="text-3xl sm:text-4xl font-bold text-white">{t('rooms.title')}</h1>
          </div>
          <p className="text-[#919BB0]">Browse all {rooms.length} public chatrooms on OTHERSPACE.</p>
        </div>
      </section>

      {/* Search + filter */}
      <section className="px-4 sm:px-6 lg:px-8 pb-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6478]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('rooms.search')}
              className="pl-10 h-11 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <Select value={sort} onValueChange={(v) => setSort(v as SortMode)}>
            <SelectTrigger className="h-11 w-full sm:w-48 bg-[#0B0F18] border-white/10 text-white">
              <List className="h-3.5 w-3.5 mr-1 text-[#919BB0]" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#101522] border-white/10">
              {sortOptions.map((s) => {
                const Icon = s.icon
                return (
                  <SelectItem key={s.id} value={s.id} className="text-white focus:bg-white/5">
                    <Icon className="h-3.5 w-3.5 mr-2" />
                    {s.label}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Quick sort chips (mobile-friendly) */}
        <div className="max-w-7xl mx-auto mt-3 flex gap-2 sm:hidden">
          {sortOptions.map((s) => {
            const Icon = s.icon
            const active = sort === s.id
            return (
              <button
                key={s.id}
                onClick={() => setSort(s.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition border',
                  active
                    ? 'bg-gradient-to-r from-[#8B7CFF]/20 to-[#43D9FF]/20 border-[#8B7CFF]/40 text-white'
                    : 'bg-[#0B0F18] border-white/5 text-[#919BB0]',
                )}
              >
                <Icon className="h-3 w-3" />
                {s.label}
              </button>
            )
          })}
        </div>
      </section>

      {/* Rooms list */}
      <section className="px-4 sm:px-6 lg:px-8 pb-12 flex-1">
        <div className="max-w-7xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1,2,3,4,5,6].map((i) => (
                <Card key={i} className="os-glass p-4 h-24">
                  <div className="os-shimmer w-full h-full rounded" />
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Hash className="h-10 w-10 mx-auto text-[#5C6478] mb-3" />
              <p className="text-[#919BB0]">{t('rooms.empty')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((r) => (
                <Card
                  key={r.id}
                  className="os-glass p-4 os-ring-hover cursor-pointer hover:border-[#8B7CFF]/40 transition"
                  onClick={() => navigate({ name: 'chat', roomId: r.id })}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] flex items-center justify-center shrink-0">
                      <Hash className="h-5 w-5 text-[#080B12]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-white truncate">{r.name}</h3>
                        {r.isOfficial && (
                          <span className="text-[9px] text-[#43D9FF] px-1.5 py-0.5 rounded bg-[#43D9FF]/10 border border-[#43D9FF]/20 shrink-0">OFFICIAL</span>
                        )}
                        {sort === 'trending' && r.messageCount / Math.max(1, r.memberCount) > 5 && (
                          <Flame className="h-3.5 w-3.5 text-[#F4B85B] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#919BB0] mt-0.5 capitalize">{r.category}</p>
                      {r.description && (
                        <p className="text-sm text-[#919BB0] mt-1 line-clamp-2">{r.description}</p>
                      )}
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#5C6478]">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {r.memberCount} {t('rooms.members')}</span>
                          <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {r.messageCount}</span>
                        </div>
                        {r.updatedAt && (
                          <span>updated {formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })}</span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#43D9FF] shrink-0 os-flip mt-1" />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
