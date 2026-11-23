'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { getSocket } from '@/lib/socket'
import { Avatar, MembershipBadge, RoleBadge } from './components/badges'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Card } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Send, MessageSquarePlus, ArrowLeft, MoreHorizontal, Search, Inbox } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'

interface DMMessage {
  id: string
  conversationId?: string
  senderId: string
  sender: { id: string; nickname: string; avatarUrl?: string | null }
  content: string
  createdAt: string
}

interface ConversationSummary {
  conversationId: string
  otherUser: { id: string; nickname: string; avatarUrl?: string | null; membershipTier?: string; status?: string }
  lastMessage: { id: string; content: string; senderId: string; createdAt: string } | null
  lastReadAt: string | null
  muted: boolean
  hidden: boolean
}

interface IncomingDMRequest {
  id: string
  sender: { id: string; nickname: string; avatarUrl?: string | null; membershipTier?: string }
  message?: string | null
  conversationId: string
}

export function MessagesView({ conversationId }: { conversationId?: string }) {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user } = useApp()
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [incomingRequests, setIncomingRequests] = useState<IncomingDMRequest[]>([])
  const [activeId, setActiveId] = useState<string | undefined>(conversationId)
  const [showRequests, setShowRequests] = useState(false)
  const [newMsgOpen, setNewMsgOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadConversations = useCallback(() => {
    fetch('/api/conversations', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setConversations(d.conversations ?? [])
        setIncomingRequests(d.incomingRequests ?? [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  useEffect(() => {
    setActiveId(conversationId)
  }, [conversationId])

  // Real-time: refresh conversations when a new DM arrives anywhere
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const onNew = (msg: DMMessage) => {
      // Only refresh if it's not the currently open conversation (which handles its own feed)
      loadConversations()
      if (msg.conversationId && msg.conversationId !== activeId && msg.senderId !== user?.id) {
        toast(`New message from ${msg.sender.nickname}`, { duration: 2500 })
      }
    }
    socket.on('dm:new', onNew)
    return () => {
      socket.off('dm:new', onNew)
    }
  }, [loadConversations, activeId, user?.id])

  const activeConvo = conversations.find((c) => c.conversationId === activeId)

  const acceptRequest = async (req: IncomingDMRequest) => {
    try {
      const res = await fetch(`/api/conversations/${req.conversationId}/accept`, { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Message request accepted')
      loadConversations()
      setActiveId(req.conversationId)
      navigate({ name: 'messages', conversationId: req.conversationId })
    } catch {
      toast.error('Failed to accept request')
    }
  }

  const declineRequest = async (req: IncomingDMRequest) => {
    try {
      const res = await fetch(`/api/conversations/${req.conversationId}/decline`, { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Request declined')
      loadConversations()
    } catch {
      toast.error('Failed to decline request')
    }
  }

  const startNewConversation = async (recipientId: string, message: string) => {
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId, message }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      if (data.conversationId) {
        // Existing conversation we already participate in — jump to it
        navigate({ name: 'messages', conversationId: data.conversationId })
      } else {
        toast.success('Message request sent')
      }
      setNewMsgOpen(false)
      loadConversations()
    } catch {
      toast.error('Failed to send message')
    }
  }

  const onSelectConversation = (id: string) => {
    setActiveId(id)
    navigate({ name: 'messages', conversationId: id })
  }

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <div className="flex items-center gap-2">
          {activeId && (
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-9 w-9 text-[#919BB0]"
              onClick={() => onSelectConversation('')}
            >
              <ArrowLeft className="h-4 w-4 os-flip" />
            </Button>
          )}
          <h1 className="text-base font-semibold text-white">{t('dm.title')}</h1>
        </div>
        <Button
          size="sm"
          onClick={() => setNewMsgOpen(true)}
          className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span className="hidden sm:inline">New message</span>
        </Button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Conversation list */}
        <aside className={cn(
          'w-full md:w-80 lg:w-96 border-r border-white/5 bg-[#0B0F18] flex flex-col shrink-0',
          activeId ? 'hidden md:flex' : 'flex',
        )}>
          <div className="p-3 border-b border-white/5">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-[#919BB0] hover:text-white"
              onClick={() => setShowRequests((v) => !v)}
            >
              <Inbox className="h-4 w-4" />
              {t('dm.requests')}
              {incomingRequests.length > 0 && (
                <span className="ml-auto bg-[#FF647C] text-white text-[10px] rounded-full px-1.5 min-w-[18px] h-4 flex items-center justify-center">
                  {incomingRequests.length}
                </span>
              )}
            </Button>
          </div>

          <ScrollArea className="flex-1 os-scroll">
            <div className="p-2 space-y-1">
              {showRequests && incomingRequests.length > 0 && (
                <div className="mb-2">
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold">
                    {t('dm.requests')}
                  </div>
                  {incomingRequests.map((req) => (
                    <div key={req.id} className="px-2 py-2 rounded-md hover:bg-white/5">
                      <div className="flex items-start gap-2.5">
                        <Avatar nickname={req.sender.nickname} url={req.sender.avatarUrl} size={36} tier={req.sender.membershipTier} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-white truncate">{req.sender.nickname}</div>
                          <div className="text-xs text-[#919BB0] truncate">{req.message ?? '(no message)'}</div>
                          <div className="flex items-center gap-1.5 mt-2">
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs bg-[#35C98B] text-[#080B12] hover:bg-[#35C98B]/80"
                              onClick={() => acceptRequest(req)}
                            >
                              {t('dm.accept')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-white/10 text-[#919BB0] hover:text-[#FF647C] hover:border-[#FF647C]/40"
                              onClick={() => declineRequest(req)}
                            >
                              {t('dm.decline')}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {loading ? (
                <div className="p-4 text-center text-[#919BB0] text-sm">{t('common.loading')}</div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center">
                  <Inbox className="h-8 w-8 mx-auto text-[#5C6478] mb-2" />
                  <p className="text-sm text-[#919BB0]">{t('dm.empty')}</p>
                </div>
              ) : (
                <>
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[#5C6478] font-semibold">
                    Conversations
                  </div>
                  {conversations.map((c) => {
                    const unread = c.lastMessage
                      && c.lastMessage.senderId !== user?.id
                      && (!c.lastReadAt || new Date(c.lastMessage.createdAt) > new Date(c.lastReadAt))
                    return (
                      <button
                        key={c.conversationId}
                        onClick={() => onSelectConversation(c.conversationId)}
                        className={cn(
                          'w-full text-left px-2 py-2.5 rounded-md transition flex items-start gap-2.5',
                          activeId === c.conversationId ? 'bg-white/5' : 'hover:bg-white/5',
                        )}
                      >
                        <Avatar nickname={c.otherUser.nickname} url={c.otherUser.avatarUrl} size={40} tier={c.otherUser.membershipTier} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-white truncate flex-1">{c.otherUser.nickname}</span>
                            {unread && <span className="w-2 h-2 rounded-full bg-[#43D9FF] shrink-0" />}
                          </div>
                          <div className="text-xs text-[#919BB0] truncate">
                            {c.lastMessage
                              ? `${c.lastMessage.senderId === user?.id ? 'You: ' : ''}${c.lastMessage.content}`
                              : 'No messages yet'}
                          </div>
                          {c.lastMessage && (
                            <div className="text-[10px] text-[#5C6478] mt-0.5">
                              {formatDistanceToNow(new Date(c.lastMessage.createdAt), { addSuffix: true })}
                            </div>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </>
              )}
            </div>
          </ScrollArea>
        </aside>

        {/* Main conversation panel */}
        <main className={cn(
          'flex-1 flex flex-col min-w-0',
          activeId ? 'flex' : 'hidden md:flex',
        )}>
          {activeId ? (
            <ConversationPanel
              key={activeId}
              conversationId={activeId}
              otherUser={activeConvo?.otherUser}
              muted={activeConvo?.muted ?? false}
              onReloadList={loadConversations}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-center p-8">
              <div>
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 mb-4">
                  <MessageSquarePlus className="h-8 w-8 text-[#43D9FF]" />
                </div>
                <h2 className="text-xl font-semibold text-white">{t('dm.title')}</h2>
                <p className="text-[#919BB0] mt-2 max-w-md">Pick a conversation on the left, or start a new one.</p>
                <Button
                  className="mt-4 bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90"
                  onClick={() => setNewMsgOpen(true)}
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  New message
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* New message dialog */}
      <NewMessageDialog
        open={newMsgOpen}
        onOpenChange={setNewMsgOpen}
        onSubmit={startNewConversation}
      />
    </div>
  )
}

function ConversationPanel({
  conversationId,
  otherUser,
  muted,
  onReloadList,
}: {
  conversationId: string
  otherUser?: ConversationSummary['otherUser']
  muted: boolean
  onReloadList: () => void
}) {
  const t = useT()
  const { user } = useApp()
  const [messages, setMessages] = useState<DMMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [other, setOther] = useState(otherUser)
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const feedRef = useRef<HTMLDivElement>(null)
  const lastTypingSent = useRef(0)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [otherTyping, setOtherTyping] = useState(false)

  // Load initial messages via REST
  const loadInitial = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/conversations/${conversationId}?limit=50`, { cache: 'no-store' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      if (data.pending) {
        // A pending incoming request — show the request message only
        setMessages([])
        setOther({
          id: data.request.senderId,
          nickname: '(pending request)',
          avatarUrl: null,
        } as any)
        return
      }
      setMessages(data.messages ?? [])
      setOther(data.otherUser ?? other ?? null)
      setCursor(data.nextCursor ?? null)
      setHasMore(!!data.nextCursor)
    } catch {
      toast.error('Failed to load conversation')
    } finally {
      setLoading(false)
    }
  }, [conversationId, other])

  useEffect(() => {
    loadInitial()
  }, [loadInitial])

  // Join socket room + listeners
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return

    const onConnect = () => { socket.emit('dm:join', { conversationId }) }
    if (socket.connected) onConnect()
    else socket.on('connect', onConnect)

    const onHistory = (data: { conversationId: string; messages: DMMessage[] }) => {
      if (data.conversationId !== conversationId) return
      setMessages(data.messages)
    }
    const onNew = (msg: DMMessage) => {
      if (msg.conversationId !== conversationId) return
      setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg])
      setOtherTyping(false)
    }
    const onTyping = (data: { conversationId: string; userId: string }) => {
      if (data.conversationId !== conversationId) return
      if (data.userId !== user?.id) setOtherTyping(true)
    }
    const onStopTyping = (data: { conversationId: string; userId: string }) => {
      if (data.conversationId !== conversationId) return
      if (data.userId !== user?.id) setOtherTyping(false)
    }
    const onEdit = ({ id, content }: { id: string; content: string; conversationId?: string }) => {
      setMessages((prev) => prev.map((m) => m.id === id ? { ...m, content } : m))
    }
    const onDelete = ({ id }: { id: string; conversationId?: string }) => {
      setMessages((prev) => prev.filter((m) => m.id !== id))
    }
    const onError = (err: any) => {
      if (err?.code) toast.error(err.message ?? err.code)
    }
    socket.on('dm:history', onHistory)
    socket.on('dm:new', onNew)
    socket.on('user:typing', onTyping)
    socket.on('user:stop_typing', onStopTyping)
    socket.on('message:edit', onEdit)
    socket.on('message:delete', onDelete)
    socket.on('error', onError)

    return () => {
      socket.off('dm:history', onHistory)
      socket.off('dm:new', onNew)
      socket.off('user:typing', onTyping)
      socket.off('user:stop_typing', onStopTyping)
      socket.off('message:edit', onEdit)
      socket.off('message:delete', onDelete)
      socket.off('error', onError)
      socket.off('connect', onConnect)
    }
  }, [conversationId, user?.id])

  // Auto-scroll on new messages
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight
    }
  }, [messages])

  const loadMore = async () => {
    if (!cursor || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await fetch(`/api/conversations/${conversationId}?limit=50&cursor=${cursor}`, { cache: 'no-store' })
      const data = await res.json()
      if (data.messages) {
        setMessages((prev) => [...data.messages, ...prev])
        setCursor(data.nextCursor ?? null)
        setHasMore(!!data.nextCursor)
      }
    } catch {
      toast.error('Failed to load more')
    } finally {
      setLoadingMore(false)
    }
  }

  const sendMessage = () => {
    const content = input.trim()
    if (!content || !user) return
    const socket = getSocket()
    if (!socket || !socket.connected) {
      toast.error('Not connected. Please wait.')
      return
    }
    socket.emit('dm:send', { conversationId, content })
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    socket.emit('user:stop_typing', { conversationId })
    setInput('')
    onReloadList()
  }

  const sendTyping = () => {
    const now = Date.now()
    if (now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now
      getSocket()?.emit('user:typing', { conversationId })
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      getSocket()?.emit('user:stop_typing', { conversationId })
    }, 3000)
  }

  const onInputChange = (value: string) => {
    setInput(value)
    if (value.length > 0) sendTyping()
  }

  const reportConversation = async () => {
    const reason = window.prompt('Report reason: harassment | threat | hate | sexual | scam | spam | illegal | other')
    if (!reason || !other) return
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectType: 'conversation',
          subjectId: conversationId,
          reason,
          description: `Conversation with ${other.nickname}`,
        }),
      })
      const data = await res.json()
      if (data.report) toast.success('Report submitted. Thank you.')
      else toast.error(data.error ?? 'Failed to submit')
    } catch {
      toast.error('Failed to submit report')
    }
  }

  const blockUser = async () => {
    if (!other) return
    if (!window.confirm(`Block ${other.nickname}? They won't be able to message you.`)) return
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: other.id }),
      })
      const data = await res.json()
      if (data.error) toast.error(data.error)
      else toast.success(`${other.nickname} blocked`)
    } catch {
      toast.error('Failed to block user')
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="os-shimmer w-32 h-1 rounded-full" />
      </div>
    )
  }

  return (
    <>
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong">
        <div className="flex items-center gap-2.5 min-w-0">
          {other && (
            <Avatar nickname={other.nickname} url={other.avatarUrl} size={36} tier={other.membershipTier} />
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
              {other?.nickname ?? 'Unknown'}
              {other?.membershipTier && other.membershipTier !== 'free' && (
                <MembershipBadge tier={other.membershipTier} />
              )}
            </div>
            <div className="text-[11px] text-[#919BB0]">
              {otherTyping ? 'typing...' : muted ? 'Muted' : 'Direct message'}
            </div>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 text-[#919BB0]">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-[#101522] border-white/10">
            <DropdownMenuItem onClick={reportConversation} className="text-[#F4B85B] focus:bg-[#F4B85B]/10 cursor-pointer">
              Report conversation
            </DropdownMenuItem>
            <DropdownMenuItem onClick={blockUser} className="text-[#FF647C] focus:bg-[#FF647C]/10 cursor-pointer">
              Block user
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div ref={feedRef} className="flex-1 overflow-y-auto os-scroll px-3 sm:px-4 py-4 space-y-1">
        {hasMore && (
          <div className="text-center pb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={loadMore}
              disabled={loadingMore}
              className="text-[#43D9FF] hover:text-[#43D9FF]/80"
            >
              {loadingMore ? 'Loading...' : 'Load earlier messages'}
            </Button>
          </div>
        )}
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center text-[#919BB0]">
            <div>
              <MessageSquarePlus className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Say hello to start the conversation.</p>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isOwn = msg.senderId === user?.id
            const prev = messages[idx - 1]
            const sameSender = prev && prev.senderId === msg.senderId
            return (
              <div
                key={msg.id}
                className={cn('os-msg-enter flex gap-2.5', sameSender ? 'mt-0.5' : 'mt-3', isOwn ? 'flex-row-reverse' : 'flex-row')}
              >
                <div className="w-8 shrink-0">
                  {!sameSender && (
                    <Avatar nickname={msg.sender.nickname} url={msg.sender.avatarUrl} size={32} />
                  )}
                </div>
                <div className={cn('max-w-[75%] flex flex-col', isOwn ? 'items-end' : 'items-start')}>
                  {!sameSender && (
                    <div className="text-[10px] text-[#5C6478] mb-0.5 px-1">
                      {isOwn ? 'You' : msg.sender.nickname}
                    </div>
                  )}
                  <div
                    className={cn(
                      'px-3 py-2 rounded-2xl text-sm break-words whitespace-pre-wrap',
                      isOwn
                        ? 'bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080B12] rounded-br-sm'
                        : 'bg-[#161D2B] text-[#F3F5FA] border border-white/5 rounded-bl-sm',
                    )}
                  >
                    {msg.content}
                  </div>
                  <div className="text-[10px] text-[#5C6478] mt-0.5 px-1">
                    {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                  </div>
                </div>
              </div>
            )
          })
        )}
        {otherTyping && (
          <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-[#919BB0]">
            <div className="flex items-center gap-0.5">
              <span className="os-typing-dot" />
              <span className="os-typing-dot" />
              <span className="os-typing-dot" />
            </div>
            <span>{other?.nickname} is typing...</span>
          </div>
        )}
      </div>

      <div className="border-t border-white/5 p-3 os-glass">
        <div className="flex items-end gap-2">
          <Input
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendMessage()
              }
            }}
            placeholder={t('dm.placeholder')}
            maxLength={2000}
            className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478] focus-visible:border-[#8B7CFF] focus-visible:ring-[#8B7CFF]/30 resize-none min-h-[44px]"
          />
          <Button
            size="icon"
            onClick={sendMessage}
            disabled={!input.trim()}
            className="bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 h-11 w-11 shrink-0"
          >
            <Send className="h-4 w-4 os-flip" />
          </Button>
        </div>
      </div>
    </>
  )
}

function NewMessageDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onSubmit: (recipientId: string, message: string) => void
}) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [found, setFound] = useState<{ id: string; nickname: string; avatarUrl?: string | null; membershipTier?: string } | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [message, setMessage] = useState('')

  const reset = () => {
    setQuery('')
    setFound(null)
    setNotFound(false)
    setMessage('')
  }

  const search = async () => {
    const q = query.trim()
    if (q.length < 3) return
    setSearching(true)
    setFound(null)
    setNotFound(false)
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(q)}`, { cache: 'no-store' })
      if (res.status === 404) {
        setNotFound(true)
        return
      }
      const data = await res.json()
      if (data.user) {
        setFound({
          id: data.user.id,
          nickname: data.user.nickname,
          avatarUrl: data.user.avatarUrl,
          membershipTier: data.user.membershipTier,
        })
      } else {
        setNotFound(true)
      }
    } catch {
      setNotFound(true)
    } finally {
      setSearching(false)
    }
  }

  const submit = () => {
    if (!found || !message.trim()) return
    onSubmit(found.id, message.trim())
    reset()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset() }}>
      <DialogContent className="bg-[#101522] border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-white">Start a new message</DialogTitle>
          <DialogDescription className="text-[#919BB0]">
            Search for someone by nickname. If they don't accept DMs from everyone, they'll need to approve your request.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C6478]" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') search() }}
                  placeholder="Nickname"
                  className="pl-9 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
                />
              </div>
              <Button
                onClick={search}
                disabled={searching || query.trim().length < 3}
                variant="outline"
                className="border-white/10 text-white hover:bg-white/5"
              >
                {searching ? 'Searching' : 'Search'}
              </Button>
            </div>
            {notFound && <p className="text-xs text-[#F4B85B]">No user with that nickname.</p>}
            {found && (
              <div className="flex items-center gap-2.5 p-2 rounded-md bg-white/5">
                <Avatar nickname={found.nickname} url={found.avatarUrl} size={36} tier={found.membershipTier} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-white truncate flex items-center gap-1.5">
                    {found.nickname}
                    {found.membershipTier && found.membershipTier !== 'free' && <MembershipBadge tier={found.membershipTier} />}
                  </div>
                  <div className="text-[11px] text-[#35C98B]">Found</div>
                </div>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="text-xs text-[#919BB0]">Message</label>
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write something..."
              maxLength={500}
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
            <p className="text-[10px] text-[#5C6478] text-right">{message.length}/500</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="border-white/10 text-white hover:bg-white/5">
            {t('common.cancel')}
          </Button>
          <Button
            onClick={submit}
            disabled={!found || !message.trim()}
            className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90"
          >
            Send request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
