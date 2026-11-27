'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { getSocket } from '@/lib/socket'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { useRouter } from '@/lib/router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, RoleBadge, MembershipBadge } from '../components/badges'
import { formatDistanceToNow } from 'date-fns'
import {
  Send, Hash, Users, Info, MoreHorizontal, Smile, Reply, Edit2, Trash2,
  Flag, Pin, Sparkles, Shield, Zap, Hand, HandHeart, BellRing, User as UserIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface Message {
  id: string
  roomId?: string
  senderId: string
  sender: { id: string; nickname: string; avatarUrl?: string | null; role?: string; membershipTier?: string }
  content: string
  type: string
  replyToId?: string | null
  editedAt?: string | null
  createdAt: string
  deletedAt?: string | null
}

interface RoomInfo {
  id: string
  name: string
  description: string | null
  category: string
  iconUrl?: string | null
  welcomeMessage?: string | null
  isOfficial: boolean
  memberCount: number
  moderators: { userId: string; nickname: string; scope: string }[]
  announcements: { id: string; title: string; body: string }[]
  members: { userId: string; nickname: string; avatarUrl?: string | null; role: string; membershipTier: string; userRole?: string }[]
}

const EMOJIS = ['😀','😂','🥰','😎','🤔','😢','😡','👍','👎','❤️','🔥','✨','🎉','💯','🙌','👀','🙏','💤','🤝','👋','🌍','🌙','☕','🎵']

export function ChatView({
  roomId,
  rooms,
  onSelectRoom,
}: {
  roomId: string
  rooms: { id: string; name: string; category: string; description?: string | null }[]
  onSelectRoom: (id: string) => void
}) {
  const t = useT()
  const { user } = useApp()
  const navigate = useRouter((s) => s.navigate)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null)
  const [onlineMembers, setOnlineMembers] = useState<{ id: string; nickname: string }[]>([])
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({})
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showRightPanel, setShowRightPanel] = useState(true)
  const [loading, setLoading] = useState(true)
  const feedRef = useRef<HTMLDivElement>(null)
  const lastTypingSent = useRef(0)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadRoom = useCallback(() => {
    fetch(`/api/rooms/${roomId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.room) {
          setRoomInfo(d.room)
          setMessages(d.messages ?? [])
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [roomId])

  useEffect(() => {
    // Reset state for the new room, then load. The synchronous setState calls
    // here are intentional: they reflect the room actually changing, which is
    // an external dependency, not derived state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    setMessages([])
    setRoomInfo(null)
    setOnlineMembers([])
    setTypingUsers({})
    loadRoom()
  }, [roomId, loadRoom])

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return

    const onConnect = () => { socket.emit('room:join', { roomId }) }
    if (socket.connected) onConnect()
    else socket.on('connect', onConnect)

    const onHistory = (data: { roomId: string; messages: Message[] }) => {
      if (data.roomId !== roomId) return
      setMessages(data.messages)
    }
    const onNew = (msg: Message) => {
      if (msg.roomId !== roomId) return
      setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg])
    }
    const onEdit = ({ id, content, editedAt }: { id: string; content: string; editedAt: string }) => {
      setMessages((prev) => prev.map((m) => m.id === id ? { ...m, content, editedAt } : m))
    }
    const onDelete = ({ id }: { id: string }) => {
      setMessages((prev) => prev.map((m) => m.id === id ? { ...m, deletedAt: new Date().toISOString(), content: '' } : m))
    }
    const onMembers = ({ members }: { roomId: string; members: { id: string; nickname: string }[] }) => {
      setOnlineMembers(members)
    }
    const onTyping = ({ userId, nickname }: { roomId: string; userId: string; nickname: string }) => {
      setTypingUsers((prev) => ({ ...prev, [userId]: nickname }))
    }
    const onStopTyping = ({ userId }: { roomId: string; userId: string }) => {
      setTypingUsers((prev) => {
        const next = { ...prev }
        delete next[userId]
        return next
      })
    }
    const onError = (err: any) => {
      if (err?.code) toast.error(err.message ?? err.code)
    }

    socket.on('room:history', onHistory)
    socket.on('message:new', onNew)
    socket.on('message:edit', onEdit)
    socket.on('message:delete', onDelete)
    socket.on('room:members', onMembers)
    socket.on('user:typing', onTyping)
    socket.on('user:stop_typing', onStopTyping)
    socket.on('error', onError)

    return () => {
      socket.emit('room:leave', { roomId })
      socket.off('room:history', onHistory)
      socket.off('message:new', onNew)
      socket.off('message:edit', onEdit)
      socket.off('message:delete', onDelete)
      socket.off('room:members', onMembers)
      socket.off('user:typing', onTyping)
      socket.off('user:stop_typing', onStopTyping)
      socket.off('error', onError)
      socket.off('connect', onConnect)
    }
  }, [roomId])

  const sendMessage = () => {
    const content = input.trim()
    if (!content || !user) return
    const socket = getSocket()
    if (!socket) {
      toast.error('Connection not initialized. Please reload the page.')
      return
    }
    // If socket isn't connected yet, wait for connection then send
    const doSend = () => {
      socket.emit('message:send', { roomId, content, replyToId: replyTo?.id })
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
      socket.emit('user:stop_typing', { roomId })
      setInput('')
      setReplyTo(null)
    }
    if (socket.connected) {
      doSend()
    } else {
      // Try to connect, then send once connected
      toast.info('Connecting to chat...')
      socket.once('connect', doSend)
      if (!socket.active) {
        socket.connect()
      }
    }
  }

  const sendTyping = () => {
    const now = Date.now()
    if (now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now
      const socket = getSocket()
      socket?.emit('user:typing', { roomId })
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      getSocket()?.emit('user:stop_typing', { roomId })
    }, 3000)
  }

  const onInputChange = (value: string) => {
    setInput(value)
    if (value.length > 0 && !editingId) sendTyping()
  }

  const editMessage = (msg: Message) => {
    setEditingId(msg.id)
    setInput(msg.content)
    setReplyTo(null)
  }

  const submitEdit = () => {
    if (!editingId) return
    const socket = getSocket()
    socket?.emit('message:edit', { messageId: editingId, content: input.trim() })
    setEditingId(null)
    setInput('')
  }

  const deleteMessage = (msg: Message) => {
    getSocket()?.emit('message:delete', { messageId: msg.id })
  }

  const reactToMessage = (msg: Message, emoji: string) => {
    getSocket()?.emit('message:reaction', { messageId: msg.id, emoji })
  }

  const sendPoke = useCallback((targetId: string, type: string = 'poke') => {
    const socket = getSocket()
    if (socket && socket.connected) {
      socket.emit('poke:send', { targetId, type })
    } else {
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

  const reportMessage = async (msg: Message) => {
    const reason = window.prompt('Report reason: harassment | threat | hate | sexual | scam | spam | illegal | other')
    if (!reason) return
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subjectType: 'message', subjectId: msg.id, reason, description: msg.content.slice(0, 500) }),
    })
    const data = await res.json()
    if (data.report) toast.success('Report submitted. Thank you.')
    else toast.error(data.error ?? 'Failed to submit')
  }

  if (loading || !roomInfo) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="os-shimmer w-32 h-1 rounded-full" />
      </div>
    )
  }

  const typingList = Object.values(typingUsers)
  const isModerator = user && ['owner','admin','global_mod','room_mod'].includes(user.role)

  return (
    <>
      <header className="flex items-center justify-between h-14 px-3 sm:px-4 border-b border-white/5 os-glass-strong">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-md bg-gradient-to-br [#9BC9EB] flex items-center justify-center shrink-0">
            <Hash className="h-4 w-4 text-[#090B0F]" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-white text-sm truncate flex items-center gap-1.5">
              {roomInfo.name}
              {roomInfo.isOfficial && <span className="text-[9px] text-[#9BC9EB] px-1.5 py-0.5 rounded bg-[#9BC9EB]/10">OFFICIAL</span>}
            </div>
            <div className="text-[11px] text-[#8D98A8] truncate">{roomInfo.memberCount} members · {onlineMembers.length} online</div>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="h-9 w-9 text-[#8D98A8]" onClick={() => setShowRightPanel((v) => !v)}>
          <Users className="h-4 w-4" />
        </Button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0">
          {roomInfo.announcements[0] && (
            <div className="px-4 py-2 bg-gradient-to-r from-[#9BC9EB]/10 to-[#9BC9EB]/10 border-b border-white/5">
              <div className="flex items-start gap-2 text-xs">
                <Pin className="h-3 w-3 text-[#9BC9EB] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[#9BC9EB]">{roomInfo.announcements[0].title}</div>
                  <div className="text-[#8D98A8]">{roomInfo.announcements[0].body}</div>
                </div>
              </div>
            </div>
          )}

          <div ref={feedRef} className="flex-1 overflow-y-auto os-scroll px-3 sm:px-4 py-4 space-y-1">
            {messages.length === 0 ? (
              <div className="flex items-center justify-center h-full text-center text-[#8D98A8]">
                <div>
                  <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>{t('chat.empty')}</p>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prev = messages[idx - 1]
                const sameSender = prev && prev.senderId === msg.senderId && prev.type !== 'system' && msg.type !== 'system'
                const isOwn = msg.senderId === user?.id
                const isSystem = msg.type === 'system'
                if (isSystem) {
                  return (
                    <div key={msg.id} className="os-msg-enter py-1 flex items-center justify-center">
                      <span className="text-[11px] text-[#5C6478] px-3 py-1 rounded-full bg-white/[0.02]">
                        {msg.content}
                      </span>
                    </div>
                  )
                }
                return (
                  <div
                    key={msg.id}
                    className={cn('os-msg-enter group flex gap-2.5 px-1 hover:bg-white/[0.02] -mx-1 rounded-md py-0.5', sameSender ? 'mt-0' : 'mt-3')}
                  >
                    <div className="w-9 shrink-0">
                      {!sameSender && (
                        <Avatar nickname={msg.sender.nickname} url={msg.sender.avatarUrl} size={36} tier={msg.sender.membershipTier} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      {!sameSender && (
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-white">{msg.sender.nickname}</span>
                          {msg.sender.role && msg.sender.role !== 'user' && <RoleBadge role={msg.sender.role} />}
                          {msg.sender.membershipTier && msg.sender.membershipTier !== 'free' && <MembershipBadge tier={msg.sender.membershipTier} />}
                          <span className="text-[10px] text-[#5C6478]">{formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}</span>
                        </div>
                      )}
                      {msg.deletedAt ? (
                        <div className="text-sm text-[#5C6478] italic">{t('chat.deleted')}</div>
                      ) : (
                        <>
                          {msg.replyToId && (
                            <div className="text-[11px] text-[#8D98A8] border-l-2 border-[#9BC9EB]/40 pl-2 mb-0.5 truncate">
                              {messages.find((m) => m.id === msg.replyToId)?.content.slice(0, 100) ?? 'Reply'}
                            </div>
                          )}
                          <div className="text-sm text-[#D3D8E0] break-words whitespace-pre-wrap">
                            {msg.content}
                            {msg.editedAt && <span className="text-[10px] text-[#5C6478] ml-1">({t('chat.edited')})</span>}
                          </div>
                        </>
                      )}
                    </div>
                    {!msg.deletedAt && (
                      <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-0.5 self-start mt-0.5">
                        <Popover>
                          <PopoverTrigger asChild>
                            <button className="h-7 w-7 flex items-center justify-center text-[#8D98A8] hover:text-white hover:bg-white/5 rounded">
                              <Smile className="h-3.5 w-3.5" />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-2 bg-[#101522] border-white/10">
                            <div className="grid grid-cols-8 gap-1">
                              {EMOJIS.map((e) => (
                                <button key={e} onClick={() => reactToMessage(msg, e)} className="text-base hover:bg-white/5 rounded p-1">
                                  {e}
                                </button>
                              ))}
                            </div>
                          </PopoverContent>
                        </Popover>
                        <button onClick={() => setReplyTo(msg)} className="h-7 w-7 flex items-center justify-center text-[#8D98A8] hover:text-white hover:bg-white/5 rounded">
                          <Reply className="h-3.5 w-3.5 os-flip" />
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="h-7 w-7 flex items-center justify-center text-[#8D98A8] hover:text-white hover:bg-white/5 rounded">
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-[#101522] border-white/10">
                            {(isOwn || isModerator) && (
                              <DropdownMenuItem onClick={() => editMessage(msg)} className="text-white focus:bg-white/5 cursor-pointer">
                                <Edit2 className="h-3.5 w-3.5 mr-2" /> {t('chat.edit')}
                              </DropdownMenuItem>
                            )}
                            {(isOwn || isModerator) && (
                              <DropdownMenuItem onClick={() => deleteMessage(msg)} className="text-[#E47B7B] focus:bg-[#E47B7B]/10 cursor-pointer">
                                <Trash2 className="h-3.5 w-3.5 mr-2" /> {t('chat.delete')}
                              </DropdownMenuItem>
                            )}
                            {!isOwn && (
                              <DropdownMenuItem onClick={() => reportMessage(msg)} className="text-[#B9A78D] focus:bg-[#B9A78D]/10 cursor-pointer">
                                <Flag className="h-3.5 w-3.5 mr-2" /> {t('chat.report')}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </div>
                )
              })
            )}
            {typingList.length > 0 && (
              <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-[#8D98A8]">
                <div className="flex items-center gap-0.5">
                  <span className="os-typing-dot" />
                  <span className="os-typing-dot" />
                  <span className="os-typing-dot" />
                </div>
                <span>
                  {typingList.length === 1 ? `${typingList[0]} is typing…` : `${typingList.length} people are typing…`}
                </span>
              </div>
            )}
          </div>

          <div className="border-t border-white/5 p-3 os-glass">
            {replyTo && (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs bg-white/5 px-2 py-1.5 rounded-md">
                <div className="min-w-0 flex-1">
                  <span className="text-[#9BC9EB]">Replying to {replyTo.sender.nickname}: </span>
                  <span className="text-[#8D98A8] truncate">{replyTo.content.slice(0, 80)}</span>
                </div>
                <button onClick={() => setReplyTo(null)} className="text-[#8D98A8] hover:text-white">✕</button>
              </div>
            )}
            {editingId && (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs bg-[#B9A78D]/10 px-2 py-1.5 rounded-md">
                <span className="text-[#B9A78D]">Editing message</span>
                <button onClick={() => { setEditingId(null); setInput('') }} className="text-[#8D98A8] hover:text-white">Cancel</button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <Input
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (editingId) submitEdit()
                    else sendMessage()
                  }
                }}
                placeholder={t('chat.placeholder')}
                maxLength={2000}
                className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478] focus-visible:border-[#9BC9EB] focus-visible:ring-[#9BC9EB]/30 resize-none min-h-[44px]"
              />
              <Button
                size="icon"
                onClick={editingId ? submitEdit : sendMessage}
                disabled={!input.trim()}
                className="bg-gradient-to-br [#9BC9EB] text-[#090B0F] hover:opacity-90 h-11 w-11 shrink-0"
              >
                <Send className="h-4 w-4 os-flip" />
              </Button>
            </div>
            <div className="mt-1 text-[10px] text-[#5C6478] flex items-center justify-between">
              <span>{input.length}/2000</span>
              <span>
                {input.startsWith('!') ? (
                  <span className="text-[#9BC9EB]">Command mode — type !help for commands</span>
                ) : (
                  <>Enter to send · Shift+Enter for newline · <button onClick={() => setInput('!help')} className="text-[#9BC9EB] hover:underline">!help</button> for commands</>
                )}
              </span>
            </div>
          </div>
        </div>

        {showRightPanel && (
          <aside className="hidden md:flex w-60 lg:w-72 flex-col border-l border-white/5 bg-[#0B0F18] shrink-0">
            <ScrollArea className="flex-1 os-scroll">
              <div className="p-3 space-y-4">
                {/* Online users — primary content of right panel */}
                <div>
                  <h3 className="text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" /> Online
                    </span>
                    <span className="text-[#54C99A]">{onlineMembers.filter((m) => m.id !== user?.id).length}</span>
                  </h3>
                  <div className="space-y-0.5">
                    {onlineMembers.filter((m) => m.id !== user?.id).length === 0 ? (
                      <div className="text-center py-6">
                        <Users className="h-6 w-6 mx-auto text-[#5C6478] opacity-30 mb-2" />
                        <p className="text-[11px] text-[#5C6478]">No one else is online right now.</p>
                        <p className="text-[10px] text-[#5C6478] mt-1">Try another room or wait for others to join.</p>
                      </div>
                    ) : (
                      onlineMembers
                        .filter((m) => m.id !== user?.id)
                        .map((m) => (
                          <DropdownMenu key={m.id}>
                            <DropdownMenuTrigger asChild>
                              <button className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-white/5 transition text-left group">
                                <span className="os-presence-dot shrink-0" style={{ width: 7, height: 7 }} />
                                <Avatar nickname={m.nickname} size={28} />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-medium text-[#D3D8E0] truncate">{m.nickname}</div>
                                  <div className="text-[10px] text-[#54C99A]">online</div>
                                </div>
                                <MoreHorizontal className="h-3.5 w-3.5 text-[#5C6478] opacity-0 group-hover:opacity-100 transition shrink-0" />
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
                    )}
                  </div>
                </div>

                {/* Room description — compact, below online users */}
                <div className="pt-2 border-t border-white/5">
                  <h3 className="text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1">
                    <Info className="h-3 w-3" /> Room info
                  </h3>
                  <p className="text-xs text-[#8D98A8] leading-relaxed">{roomInfo.description}</p>
                  {roomInfo.moderators.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {roomInfo.moderators.map((m) => (
                        <span key={m.userId} className="text-[9px] text-[#9BC9EB] px-1.5 py-0.5 rounded bg-[#9BC9EB]/8 border border-[#9BC9EB]/15">
                          {m.nickname}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Suggested rooms — compact */}
                <div className="pt-2 border-t border-white/5">
                  <h3 className="text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1">
                    <Hash className="h-3 w-3" /> Suggested
                  </h3>
                  <div className="space-y-0.5">
                    {rooms.filter((r) => r.id !== roomId).slice(0, 4).map((r) => (
                      <button
                        key={r.id}
                        onClick={() => onSelectRoom(r.id)}
                        className="w-full flex items-center gap-2 px-1.5 py-1 rounded hover:bg-white/5 text-left transition"
                      >
                        <Hash className="h-3 w-3 text-[#9BC9EB]/60 shrink-0" />
                        <span className="text-[11px] text-[#8D98A8] hover:text-white truncate">{r.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </aside>
        )}
      </div>
    </>
  )
}
