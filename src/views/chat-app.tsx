'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { getSocket, disposeSocket } from '@/lib/socket'
import { Logo } from './components/logo'
import { Avatar, RoleBadge, MembershipBadge } from './components/badges'
import { LanguagePicker } from './components/language-picker'
import { ChatView } from './chat/chat-view'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Home, Compass, MessageSquare, Users, Bell, User as UserIcon,
  Crown, Settings, LogOut, Shield, Menu, Search, Hash, Sparkles,
  MoreHorizontal, Send, Hand, Zap, HandHeart, BellRing,
} from 'lucide-react'
import { toast } from 'sonner'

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

export function ChatApp({ roomId }: { roomId?: string }) {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user, setUser, locale, setLocale } = useApp()
  const [rooms, setRooms] = useState<Room[]>([])
  const [activeRoomId, setActiveRoomId] = useState<string | undefined>(roomId)
  const [onlineCount, setOnlineCount] = useState(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [unreadDMs, setUnreadDMs] = useState(0)
  const [incomingRequests, setIncomingRequests] = useState(0)
  const [roomMembers, setRoomMembers] = useState<{ id: string; nickname: string; avatarUrl?: string | null; role?: string; membershipTier?: string }[]>([])

  // Load rooms
  useEffect(() => {
    fetch('/api/rooms')
      .then((r) => r.json())
      .then((d) => setRooms(d.rooms ?? []))
      .catch(() => {})
  }, [])

  // Default room
  useEffect(() => {
    if (!activeRoomId && rooms.length > 0) {
      setActiveRoomId(rooms[0].id)
    }
  }, [rooms, activeRoomId])

  // Clear online members when switching rooms
  useEffect(() => {
    setRoomMembers([])
  }, [activeRoomId])

  // Keep URL in sync
  useEffect(() => {
    if (activeRoomId && activeRoomId !== roomId) {
      navigate({ name: 'chat', roomId: activeRoomId })
    }
  }, [activeRoomId])

  // Load unread counts
  const loadUnread = () => {
    fetch('/api/notifications').then((r) => r.json()).then((d) => setUnreadNotifs(d.unreadCount ?? 0)).catch(() => {})
    fetch('/api/conversations').then((r) => r.json()).then((d) => {
      setIncomingRequests(d.incomingRequests?.length ?? 0)
      // Unread DMs approximation: count conversations whose last message sender != me and lastReadAt < lastMessage.createdAt
      const me = user?.id
      const unread = (d.conversations ?? []).filter((c: any) => c.lastMessage && c.lastMessage.senderId !== me && (!c.lastReadAt || new Date(c.lastMessage.createdAt) > new Date(c.lastReadAt))).length
      setUnreadDMs(unread)
    }).catch(() => {})
  }
  useEffect(() => { loadUnread() }, [user?.id])
  useEffect(() => {
    const interval = setInterval(loadUnread, 30_000)
    return () => clearInterval(interval)
  }, [user?.id])

  // Socket connection
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const onConnect = () => {
      console.log('[OTHERSPACE] connected to real-time gateway')
    }
    const onDisconnect = () => {
      console.log('[OTHERSPACE] disconnected')
    }
    const onError = (err: any) => {
      if (err?.message === 'unauthorized') {
        toast.error('Session expired. Please re-enter.')
        navigate({ name: 'enter' })
      }
    }
    const onNotif = () => {
      setUnreadNotifs((n) => n + 1)
      loadUnread()
    }
    // Room members update (online users in current room)
    const onRoomMembers = (data: { roomId: string; members: { id: string; nickname: string }[] }) => {
      setRoomMembers(data.members)
    }
    const onUserJoined = (data: { userId: string; nickname: string }) => {
      setRoomMembers((prev) => {
        if (prev.some((m) => m.id === data.userId)) return prev
        return [...prev, { id: data.userId, nickname: data.nickname }]
      })
    }
    const onUserLeft = (data: { userId: string }) => {
      setRoomMembers((prev) => prev.filter((m) => m.id !== data.userId))
    }
    // Poke received
    const onPoke = (data: { fromId: string; fromNickname: string; type: string; isPokeBack: boolean }) => {
      const emoji = data.type === 'poke' ? '👉' : data.type === 'wave' ? '👋' : data.type === 'highfive' ? '🙌' : '🫳'
      const action = data.type === 'poke' ? 'poked' : data.type === 'wave' ? 'waved at' : data.type === 'highfive' ? 'high-fived' : 'nudged'
      toast(`${emoji} ${data.fromNickname} ${action} you!${data.isPokeBack ? ' (poke back!)' : ''}`, {
        duration: 6000,
        action: {
          label: 'Poke back',
          onClick: () => sendPoke(data.fromId, data.type),
        },
      })
      setUnreadNotifs((n) => n + 1)
    }
    const onPokeSent = (data: { targetId: string; type: string; isPokeBack: boolean }) => {
      const emoji = data.type === 'poke' ? '👉' : data.type === 'wave' ? '👋' : data.type === 'highfive' ? '🙌' : '🫳'
      toast.success(`${emoji} ${data.isPokeBack ? 'Poked back!' : 'Sent!'}`)
    }
    const onPokeFailed = (data: { targetId: string; message: string }) => {
      toast.error(data.message)
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('error', onError)
    socket.on('notification:new', onNotif)
    socket.on('dm:new', loadUnread)
    socket.on('room:members', onRoomMembers)
    socket.on('room:userJoined', onUserJoined)
    socket.on('room:userLeft', onUserLeft)
    socket.on('poke:new', onPoke)
    socket.on('poke:sent', onPokeSent)
    socket.on('poke:failed', onPokeFailed)
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('error', onError)
      socket.off('notification:new', onNotif)
      socket.off('dm:new', loadUnread)
      socket.off('room:members', onRoomMembers)
      socket.off('room:userJoined', onUserJoined)
      socket.off('room:userLeft', onUserLeft)
      socket.off('poke:new', onPoke)
      socket.off('poke:sent', onPokeSent)
      socket.off('poke:failed', onPokeFailed)
    }
  }, [navigate, activeRoomId])

  // Online count poll (every 30s)
  useEffect(() => {
    const fetchOnline = () => {
      fetch('/api/public/stats').then((r) => r.json()).then((d) => setOnlineCount(d.online ?? 0)).catch(() => {})
    }
    fetchOnline()
    const interval = setInterval(fetchOnline, 30_000)
    return () => clearInterval(interval)
  }, [])

  const logout = async () => {
    disposeSocket()
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
    navigate({ name: 'landing' })
  }

  const sendPoke = useCallback((targetId: string, type: string = 'poke') => {
    const socket = getSocket()
    if (socket && socket.connected) {
      socket.emit('poke:send', { targetId, type })
    } else {
      // Fallback to REST API
      fetch('/api/poke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, type }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.error) toast.error(d.error)
          else toast.success(d.message ?? 'Sent!')
        })
        .catch(() => toast.error('Failed to send'))
    }
  }, [])

  const isAdmin = user && ['owner','admin','global_mod','support'].includes(user.role)

  const navItems = useMemo(() => [
    { icon: Home, label: t('nav.home'), onClick: () => { setActiveRoomId(undefined); navigate({ name: 'chat' }); setMobileNavOpen(false) }, active: !activeRoomId },
    { icon: Compass, label: t('nav.explore'), onClick: () => { navigate({ name: 'explore' }); setMobileNavOpen(false) } },
    { icon: MessageSquare, label: t('nav.messages'), onClick: () => { navigate({ name: 'messages' }); setMobileNavOpen(false) }, badge: unreadDMs + incomingRequests },
    { icon: Users, label: t('nav.friends'), onClick: () => { navigate({ name: 'friends' }); setMobileNavOpen(false) } },
    { icon: Bell, label: t('nav.notifications'), onClick: () => { navigate({ name: 'notifications' }); setMobileNavOpen(false) }, badge: unreadNotifs },
  ], [t, navigate, activeRoomId, unreadDMs, unreadNotifs, incomingRequests])

  const roomsByCategory = useMemo(() => {
    const map: Record<string, Room[]> = {}
    for (const r of rooms) {
      if (!map[r.category]) map[r.category] = []
      map[r.category].push(r)
    }
    return map
  }, [rooms])

  return (
    <div className="h-screen flex flex-col bg-[#090B0F] overflow-hidden">
      {/* Top bar (mobile) */}
      <header className="md:hidden flex items-center justify-between h-14 px-3 border-b border-white/5 os-glass-strong">
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0 bg-[#0B0F18] border-white/5">
            <SidebarContent />
          </SheetContent>
        </Sheet>
        <Logo size={20} />
        <LanguagePicker locale={locale} onChange={setLocale} />
      </header>

      {/* Desktop: 3-column layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar — desktop */}
        <aside className="hidden md:flex w-60 lg:w-64 flex-col border-r border-white/5 bg-[#0B0F18] shrink-0">
          <SidebarContent />
        </aside>

        {/* Rooms list */}
        <aside className="hidden md:flex w-60 lg:w-72 flex-col border-r border-white/5 bg-[#090B0F] shrink-0">
          <div className="p-3 border-b border-white/5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold text-[#8D98A8] uppercase tracking-wider">Public rooms</h2>
              <span className="text-[10px] text-[#54C99A] flex items-center gap-1">
                <span className="os-presence-dot" style={{ width: 6, height: 6 }} />
                {onlineCount} online
              </span>
            </div>
          </div>
          <ScrollArea className="flex-1 os-scroll">
            <div className="p-2 space-y-1">
              {Object.entries(roomsByCategory).map(([cat, rs]) => (
                <div key={cat} className="mb-2">
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold">{cat}</div>
                  {rs.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setActiveRoomId(r.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-md transition flex items-start gap-2 ${
                        activeRoomId === r.id ? 'bg-white/5 text-white' : 'text-[#8D98A8] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Hash className="h-4 w-4 mt-0.5 shrink-0 text-[#9BC9EB]/60" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate flex items-center gap-1">
                          {r.name}
                          {r.isOfficial && <span className="text-[9px] text-[#9BC9EB]">●</span>}
                        </div>
                        <div className="text-[11px] text-[#5C6478] truncate">{r.memberCount} members · {r.messageCount} msgs</div>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </ScrollArea>
        </aside>

        {/* Main chat */}
        <main className="flex-1 flex flex-col min-w-0">
          {activeRoomId ? (
            <ChatView roomId={activeRoomId} rooms={rooms} onSelectRoom={setActiveRoomId} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-center p-8">
              <div>
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#9BC9EB]/20 to-[#9BC9EB]/20 mb-4">
                  <Sparkles className="h-8 w-8 text-[#9BC9EB]" />
                </div>
                <h2 className="text-xl font-semibold text-white">Select a room to start chatting</h2>
                <p className="text-[#8D98A8] mt-2">Pick one from the left, or explore more.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 border-white/10 text-white hover:bg-white/5"
                  onClick={() => navigate({ name: 'explore' })}
                >
                  <Compass className="h-4 w-4 mr-1" />
                  {t('nav.explore')}
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden flex items-center justify-around border-t border-white/5 os-glass-strong h-14">
        {navItems.slice(0, 5).map((item, i) => {
          const Icon = item.icon
          return (
            <button
              key={i}
              onClick={item.onClick}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 relative ${
                item.active ? 'text-[#9BC9EB]' : 'text-[#8D98A8]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px]">{item.label}</span>
              {item.badge ? (
                <span className="absolute top-0 right-1 bg-[#E47B7B] text-white text-[9px] rounded-full px-1.5 py-0.5 min-w-[16px] h-4 flex items-center justify-center">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>
    </div>
  )

  function SidebarContent() {
    if (!user) return null
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-white/5">
          <button onClick={() => navigate({ name: 'chat' })}>
            <Logo size={22} />
          </button>
        </div>
        <ScrollArea className="flex-1 os-scroll">
          <nav className="p-2 space-y-0.5">
            {navItems.map((item, i) => {
              const Icon = item.icon
              return (
                <button
                  key={i}
                  onClick={item.onClick}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition relative ${
                    item.active ? 'bg-white/5 text-white' : 'text-[#8D98A8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.badge ? (
                    <span className="bg-[#E47B7B] text-white text-[10px] rounded-full px-1.5 min-w-[18px] h-4 flex items-center justify-center">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : null}
                </button>
              )
            })}
            <div className="my-2 border-t border-white/5" />
            <button onClick={() => navigate({ name: 'profile', nickname: user.nickname })} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#8D98A8] hover:bg-white/5 hover:text-white transition">
              <UserIcon className="h-4 w-4 shrink-0" />
              {t('nav.profile')}
            </button>
            <button onClick={() => navigate({ name: 'membership' })} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#8D98A8] hover:bg-white/5 hover:text-white transition">
              <Crown className="h-4 w-4 shrink-0 text-[#B9A78D]" />
              {t('nav.premium')}
            </button>
            <button onClick={() => navigate({ name: 'settings' })} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#8D98A8] hover:bg-white/5 hover:text-white transition">
              <Settings className="h-4 w-4 shrink-0" />
              {t('nav.settings')}
            </button>
            {isAdmin && (
              <button onClick={() => navigate({ name: 'admin' })} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#9BC9EB] hover:bg-white/5 transition">
                <Shield className="h-4 w-4 shrink-0" />
                {t('nav.admin')}
              </button>
            )}
            <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#E47B7B] hover:bg-[#E47B7B]/10 transition">
              <LogOut className="h-4 w-4 shrink-0 os-flip" />
              {t('nav.logout')}
            </button>
          </nav>

          {/* Online users in current room */}
          {activeRoomId && (
            <div className="mt-2 pt-2 border-t border-white/5">
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold flex items-center justify-between">
                <span>Online in room</span>
                <span className="text-[#54C99A]">{roomMembers.filter((m) => m.id !== user.id).length}</span>
              </div>
              <div className="px-1 pb-1 space-y-0.5 max-h-48 overflow-y-auto os-scroll">
                {roomMembers.filter((m) => m.id !== user.id).length === 0 ? (
                  <div className="px-2 py-2 text-[11px] text-[#5C6478] text-center">You're the only one here</div>
                ) : roomMembers
                  .filter((m) => m.id !== user.id)
                  .map((m) => (
                    <DropdownMenu key={m.id}>
                      <DropdownMenuTrigger asChild>
                        <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white/5 transition text-left group">
                          <span className="os-presence-dot" style={{ width: 6, height: 6 }} />
                          <Avatar nickname={m.nickname} url={m.avatarUrl} size={22} />
                          <span className="text-xs text-[#D3D8E0] truncate flex-1">{m.nickname}</span>
                          <MoreHorizontal className="h-3 w-3 text-[#5C6478] opacity-0 group-hover:opacity-100 transition" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-[#141820] border-white/10 w-48">
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => navigate({ name: 'messages' })}
                        >
                          <Send className="h-3.5 w-3.5 mr-2 text-[#9BC9EB]" />
                          Send message
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => sendPoke(m.id, 'poke')}
                        >
                          <Zap className="h-3.5 w-3.5 mr-2 text-[#B9A78D]" />
                          Poke
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => sendPoke(m.id, 'wave')}
                        >
                          <Hand className="h-3.5 w-3.5 mr-2 text-[#9BC9EB]" />
                          Wave
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => sendPoke(m.id, 'highfive')}
                        >
                          <HandHeart className="h-3.5 w-3.5 mr-2 text-[#54C99A]" />
                          High-five
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => sendPoke(m.id, 'nudge')}
                        >
                          <BellRing className="h-3.5 w-3.5 mr-2 text-[#B9A78D]" />
                          Nudge
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-white/5" />
                        <DropdownMenuItem
                          className="text-[#D3D8E0] focus:bg-white/5 cursor-pointer"
                          onClick={() => navigate({ name: 'profile', nickname: m.nickname })}
                        >
                          <UserIcon className="h-3.5 w-3.5 mr-2" />
                          View profile
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ))
                }
              </div>
            </div>
          )}
        </ScrollArea>
        {/* Current user card */}
        <div className="p-3 border-t border-white/5">
          <button
            onClick={() => navigate({ name: 'profile', nickname: user.nickname })}
            className="w-full flex items-center gap-2.5 p-2 rounded-md hover:bg-white/5 transition text-left"
          >
            <Avatar nickname={user.nickname} url={user.avatarUrl} size={36} tier={user.membershipTier} frame={user.avatarFrame} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-white truncate flex items-center gap-1">
                {user.nickname}
                <MembershipBadge tier={user.membershipTier} />
              </div>
              <div className="text-[11px] text-[#8D98A8] truncate flex items-center gap-1">
                <RoleBadge role={user.role} />
                {user.accountType === 'guest' ? 'Guest' : 'Registered'}
              </div>
            </div>
          </button>
        </div>
      </div>
    )
  }
}
