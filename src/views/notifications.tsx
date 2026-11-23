'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Bell, CheckCheck, MessageSquare, UserPlus, Heart, ShieldAlert, AtSign, Megaphone, Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'

interface Notification {
  id: string
  type: string
  title: string
  body?: string | null
  actorId?: string | null
  readAt: string | null
  createdAt: string
  link?: string | null
}

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dm_request: MessageSquare,
  dm_accept: MessageSquare,
  friend_request: UserPlus,
  friend_accept: Heart,
  mention: AtSign,
  mod_notice: ShieldAlert,
  announcement: Megaphone,
  system: Sparkles,
}

export function NotificationsView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [markingAll, setMarkingAll] = useState(false)

  const load = useCallback(() => {
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setNotifications(d.notifications ?? [])
        setUnreadCount(d.unreadCount ?? 0)
      })
      .catch(() => toast.error('Failed to load notifications'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const markAllRead = async () => {
    setMarkingAll(true)
    try {
      const res = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))
      setUnreadCount(0)
      toast.success('All marked as read')
    } catch {
      toast.error('Failed to mark all as read')
    } finally {
      setMarkingAll(false)
    }
  }

  const handleClick = async (n: Notification) => {
    // Mark as read locally + on server
    if (!n.readAt) {
      setNotifications((prev) => prev.map((x) => x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x))
      setUnreadCount((c) => Math.max(0, c - 1))
      try {
        await fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: n.id }),
        })
      } catch {}
    }
    if (n.link) {
      // Parse hash link like '#/messages/xyz'
      const hash = n.link.replace(/^#\/?/, '')
      const segments = hash.split('/').filter(Boolean)
      if (segments.length > 0) {
        const [first, second] = segments
        switch (first) {
          case 'messages': navigate({ name: 'messages', conversationId: second }); return
          case 'friends': navigate({ name: 'friends' }); return
          case 'chat': navigate({ name: 'chat', roomId: second }); return
          case 'profile': navigate({ name: 'profile', nickname: second ? decodeURIComponent(second) : undefined }); return
          case 'admin': navigate({ name: 'admin', tab: second }); return
          case 'notifications': navigate({ name: 'notifications' }); return
          case 'membership': navigate({ name: 'membership' }); return
          case 'settings': navigate({ name: 'settings' }); return
          default: return
        }
      }
    }
  }

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-white">{t('notif.title')}</h1>
          {unreadCount > 0 && (
            <span className="bg-[#FF647C] text-white text-[10px] rounded-full px-1.5 min-w-[18px] h-4 flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={markAllRead}
          disabled={markingAll || unreadCount === 0}
          className="border-white/10 text-white hover:bg-white/5"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          {t('notif.markAll')}
        </Button>
      </header>

      <ScrollArea className="flex-1 os-scroll">
        <div className="max-w-2xl mx-auto p-4">
          {loading ? (
            <p className="text-sm text-[#919BB0] text-center py-8">{t('common.loading')}</p>
          ) : notifications.length === 0 ? (
            <div className="text-center py-20">
              <Bell className="h-10 w-10 mx-auto text-[#5C6478] mb-3" />
              <p className="text-sm text-[#919BB0]">{t('notif.empty')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => {
                const Icon = TYPE_ICONS[n.type] ?? Bell
                const unread = !n.readAt
                return (
                  <Card
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={cn(
                      'p-3.5 cursor-pointer os-ring-hover flex items-start gap-3 transition',
                      unread ? 'bg-[#161D2B]/80 border-[#8B7CFF]/30' : 'bg-[#0B0F18]/60 border-white/5 opacity-70',
                    )}
                  >
                    <div className={cn(
                      'shrink-0 w-9 h-9 rounded-lg flex items-center justify-center border',
                      unread
                        ? 'bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border-[#8B7CFF]/30'
                        : 'bg-white/5 border-white/5',
                    )}>
                      <Icon className={cn('h-4 w-4', unread ? 'text-[#43D9FF]' : 'text-[#5C6478]')} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-white flex items-center gap-1.5">
                        <span className="truncate">{n.title}</span>
                        {unread && <span className="w-1.5 h-1.5 rounded-full bg-[#43D9FF] shrink-0" />}
                      </div>
                      {n.body && <p className="text-xs text-[#919BB0] mt-0.5 line-clamp-2">{n.body}</p>}
                      <div className="text-[10px] text-[#5C6478] mt-1">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
