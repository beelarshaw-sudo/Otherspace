'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Avatar, MembershipBadge } from './components/badges'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Users, UserPlus, MessageSquare, UserMinus, Search, Clock, Check, X, UserX,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'

interface Friend {
  id: string
  nickname: string
  avatarUrl?: string | null
  membershipTier?: string
  status: string
  lastSeenAt: string | null
  showOnline: boolean
  friendsSince: string
}

interface FriendRequestItem {
  id: string
  sender?: { id: string; nickname: string; avatarUrl?: string | null; membershipTier?: string }
  recipient?: { id: string; nickname: string; avatarUrl?: string | null; membershipTier?: string }
  message?: string | null
  createdAt: string
}

export function FriendsView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user } = useApp()
  const [friends, setFriends] = useState<Friend[]>([])
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([])
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

  const load = useCallback(() => {
    fetch('/api/friends', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setFriends(d.friends ?? [])
        setIncoming(d.incoming ?? [])
        setOutgoing(d.outgoing ?? [])
      })
      .catch(() => toast.error('Failed to load friends'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return friends
    return friends.filter((f) => f.nickname.toLowerCase().includes(q))
  }, [friends, query])

  const onlineFriends = useMemo(() => {
    const now = Date.now()
    return filteredFriends.filter((f) => f.showOnline && f.lastSeenAt && (now - new Date(f.lastSeenAt).getTime()) < 5 * 60 * 1000)
  }, [filteredFriends])

  const acceptRequest = async (req: FriendRequestItem) => {
    try {
      const res = await fetch(`/api/friends/${req.id}/accept`, { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`You are now friends with ${req.sender?.nickname}`)
      load()
    } catch {
      toast.error('Failed to accept request')
    }
  }

  const declineRequest = async (req: FriendRequestItem) => {
    try {
      const res = await fetch(`/api/friends/${req.id}/decline`, { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Request declined')
      load()
    } catch {
      toast.error('Failed to decline request')
    }
  }

  const cancelOutgoing = async (req: FriendRequestItem) => {
    try {
      const res = await fetch(`/api/friends/${req.id}/decline`, { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Request canceled')
      load()
    } catch {
      toast.error('Failed to cancel request')
    }
  }

  const removeFriend = async (friend: Friend) => {
    if (!window.confirm(`Remove ${friend.nickname} from your friends?`)) return
    try {
      const res = await fetch(`/api/friends/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendId: friend.id }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`${friend.nickname} removed`)
      load()
    } catch {
      toast.error('Failed to remove friend')
    }
  }

  const messageFriend = async (friend: Friend) => {
    // Try to find existing conversation
    try {
      const res = await fetch('/api/conversations', { cache: 'no-store' })
      const data = await res.json()
      const existing = (data.conversations ?? []).find((c: any) => c.otherUser?.id === friend.id)
      if (existing) {
        navigate({ name: 'messages', conversationId: existing.conversationId })
        return
      }
      // No existing conversation — start one
      const startRes = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: friend.id, message: 'Hi!' }),
      })
      const startData = await startRes.json()
      if (startData.error) {
        toast.error(startData.error)
        return
      }
      if (startData.conversationId) {
        navigate({ name: 'messages', conversationId: startData.conversationId })
      } else {
        toast.success('Message request sent')
      }
    } catch {
      toast.error('Failed to start conversation')
    }
  }

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <h1 className="text-base font-semibold text-white">{t('friends.title')}</h1>
        <span className="text-xs text-[#919BB0]">{friends.length} friends · {incoming.length} requests</span>
      </header>

      <div className="p-3 border-b border-white/5">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C6478]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('friends.search')}
            className="pl-9 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 os-scroll">
        <div className="max-w-3xl mx-auto p-4 space-y-6">
          {/* Incoming requests */}
          {incoming.length > 0 && (
            <Section title={t('friends.requests')} icon={<UserPlus className="h-3.5 w-3.5" />} count={incoming.length}>
              {incoming.map((req) => (
                <RequestCard
                  key={req.id}
                  req={req}
                  direction="incoming"
                  onAccept={() => acceptRequest(req)}
                  onDecline={() => declineRequest(req)}
                  onViewProfile={() => req.sender && navigate({ name: 'profile', nickname: req.sender.nickname })}
                />
              ))}
            </Section>
          )}

          {/* Outgoing requests */}
          {outgoing.length > 0 && (
            <Section title="Outgoing requests" icon={<Clock className="h-3.5 w-3.5" />} count={outgoing.length}>
              {outgoing.map((req) => (
                <RequestCard
                  key={req.id}
                  req={req}
                  direction="outgoing"
                  onCancel={() => cancelOutgoing(req)}
                  onViewProfile={() => req.recipient && navigate({ name: 'profile', nickname: req.recipient.nickname })}
                />
              ))}
            </Section>
          )}

          {/* Online friends */}
          {onlineFriends.length > 0 && (
            <Section title={t('friends.online')} icon={<Users className="h-3.5 w-3.5" />} count={onlineFriends.length}>
              {onlineFriends.map((f) => (
                <FriendCard
                  key={f.id}
                  friend={f}
                  onMessage={() => messageFriend(f)}
                  onRemove={() => removeFriend(f)}
                  onViewProfile={() => navigate({ name: 'profile', nickname: f.nickname })}
                />
              ))}
            </Section>
          )}

          {/* All friends */}
          <Section title={t('friends.all')} icon={<Users className="h-3.5 w-3.5" />} count={filteredFriends.length}>
            {loading ? (
              <p className="text-sm text-[#919BB0] py-4 text-center">{t('common.loading')}</p>
            ) : filteredFriends.length === 0 ? (
              <div className="py-10 text-center">
                <Users className="h-8 w-8 mx-auto text-[#5C6478] mb-2" />
                <p className="text-sm text-[#919BB0]">
                  {query ? 'No friends match your search.' : t('friends.empty')}
                </p>
                {!query && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 border-white/10 text-white hover:bg-white/5"
                    onClick={() => navigate({ name: 'explore' })}
                  >
                    {t('nav.explore')}
                  </Button>
                )}
              </div>
            ) : (
              filteredFriends.map((f) => (
                <FriendCard
                  key={f.id}
                  friend={f}
                  onMessage={() => messageFriend(f)}
                  onRemove={() => removeFriend(f)}
                  onViewProfile={() => navigate({ name: 'profile', nickname: f.nickname })}
                />
              ))
            )}
          </Section>
        </div>
      </ScrollArea>
    </div>
  )
}

function Section({ title, icon, count, children }: { title: string; icon: React.ReactNode; count?: number; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-3 flex items-center gap-1.5">
        {icon}
        {title}
        {count !== undefined && <span className="text-[#43D9FF]">· {count}</span>}
      </h2>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function FriendCard({
  friend,
  onMessage,
  onRemove,
  onViewProfile,
}: {
  friend: Friend
  onMessage: () => void
  onRemove: () => void
  onViewProfile: () => void
}) {
  const t = useT()
  const isOnline = friend.showOnline && friend.lastSeenAt && (Date.now() - new Date(friend.lastSeenAt).getTime()) < 5 * 60 * 1000
  return (
    <Card className="os-glass p-3 flex items-center gap-3 os-ring-hover">
      <button onClick={onViewProfile} className="relative shrink-0">
        <Avatar nickname={friend.nickname} url={friend.avatarUrl} size={44} tier={friend.membershipTier} />
        {isOnline && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#35C98B] border-2 border-[#0B0F18]" />
        )}
      </button>
      <div className="min-w-0 flex-1">
        <button onClick={onViewProfile} className="text-left">
          <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
            {friend.nickname}
            {friend.membershipTier && friend.membershipTier !== 'free' && <MembershipBadge tier={friend.membershipTier} />}
          </div>
        </button>
        <div className="text-[11px] text-[#919BB0] truncate">
          {isOnline ? (
            <span className="text-[#35C98B]">Online now</span>
          ) : friend.lastSeenAt ? (
            `Last seen ${formatDistanceToNow(new Date(friend.lastSeenAt), { addSuffix: true })}`
          ) : (
            'Offline'
          )}
          {friend.friendsSince && (
            <span className="ml-2">· Friends since {formatDistanceToNow(new Date(friend.friendsSince), { addSuffix: true })}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button
          size="sm"
          variant="ghost"
          onClick={onMessage}
          className="h-8 w-8 p-0 text-[#919BB0] hover:text-[#43D9FF] hover:bg-[#43D9FF]/10"
          title={t('profile.message')}
        >
          <MessageSquare className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onRemove}
          className="h-8 w-8 p-0 text-[#919BB0] hover:text-[#FF647C] hover:bg-[#FF647C]/10"
          title={t('friends.remove')}
        >
          <UserMinus className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  )
}

function RequestCard({
  req,
  direction,
  onAccept,
  onDecline,
  onCancel,
  onViewProfile,
}: {
  req: FriendRequestItem
  direction: 'incoming' | 'outgoing'
  onAccept?: () => void
  onDecline?: () => void
  onCancel?: () => void
  onViewProfile: () => void
}) {
  const t = useT()
  const target = direction === 'incoming' ? req.sender : req.recipient
  if (!target) return null
  return (
    <Card className="os-glass p-3 flex items-center gap-3">
      <button onClick={onViewProfile} className="shrink-0">
        <Avatar nickname={target.nickname} url={target.avatarUrl} size={44} tier={target.membershipTier} />
      </button>
      <div className="min-w-0 flex-1">
        <button onClick={onViewProfile} className="text-left">
          <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
            {target.nickname}
            {target.membershipTier && target.membershipTier !== 'free' && <MembershipBadge tier={target.membershipTier} />}
          </div>
        </button>
        <div className="text-[11px] text-[#919BB0] truncate">
          {direction === 'incoming' ? (req.message || 'Sent you a friend request') : 'Pending request'}
          {' · '}
          {formatDistanceToNow(new Date(req.createdAt), { addSuffix: true })}
        </div>
      </div>
      {direction === 'incoming' ? (
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="sm"
            onClick={onAccept}
            className="h-8 px-3 bg-[#35C98B] text-[#080B12] hover:bg-[#35C98B]/80"
          >
            <Check className="h-3.5 w-3.5" />
            {t('friends.accept')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onDecline}
            className="h-8 px-3 border-white/10 text-[#919BB0] hover:text-[#FF647C] hover:border-[#FF647C]/40"
          >
            <X className="h-3.5 w-3.5" />
            {t('friends.decline')}
          </Button>
        </div>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={onCancel}
          className="h-8 px-3 border-white/10 text-[#919BB0] hover:text-[#FF647C] hover:border-[#FF647C]/40"
        >
          <UserX className="h-3.5 w-3.5" />
          Cancel
        </Button>
      )}
    </Card>
  )
}
