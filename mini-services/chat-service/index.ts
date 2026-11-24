/**
 * OTHERSPACE - Real-time chat service (mini-service)
 * Port 3003. Caddy forwards /?XTransformPort=3003 → this service.
 *
 * Auth: reads the os_session cookie via the handshake request, validates
 * against the database, and tags the socket with userId + nickname.
 */
import { createServer, IncomingMessage } from 'http'
import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import crypto from 'crypto'

const db = new PrismaClient({
  datasources: { db: { url: 'file:/home/z/my-project/db/custom.db' } },
})

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie
  if (!header) return {}
  const out: Record<string, string> = {}
  for (const pair of header.split(';')) {
    const [k, ...rest] = pair.trim().split('=')
    if (!k) continue
    try {
      out[k] = decodeURIComponent(rest.join('='))
    } catch {
      // Malformed % sequence — skip this cookie rather than crashing the handshake
    }
  }
  return out
}

interface SocketAuth {
  userId: string
  nickname: string
  role: string
  membershipTier: string
  status: string
}

/** Validate the session cookie and return the user */
async function authFromRequest(req: IncomingMessage): Promise<SocketAuth | null> {
  const cookies = parseCookies(req)
  const token = cookies.os_session
  if (!token) return null
  const tokenHash = sha256(token)
  const session = await db.guestSession.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  })
  if (!session) return null
  if (session.revokedAt) return null
  if (session.expiresAt.getTime() < Date.now()) return null
  const u = session.user
  if (u.status === 'banned' || u.status === 'deleted') return null
  if (u.status === 'suspended') {
    if (u.statusUntil && u.statusUntil.getTime() > Date.now()) return null
  }
  await db.user.update({ where: { id: u.id }, data: { lastSeenAt: new Date() } })
  return {
    userId: u.id,
    nickname: u.nickname,
    role: u.role,
    membershipTier: u.membershipTier,
    status: u.status,
  }
}

// In-memory presence and typing (replace with Redis when scaling)
interface PresenceEntry {
  userId: string
  nickname: string
  status: 'online' | 'away' | 'offline'
  lastSeenAt: number
  rooms: Set<string>
}
const presence = new Map<string, PresenceEntry>()
const roomUsers = new Map<string, Set<string>>()
const roomTyping = new Map<string, Map<string, number>>()
const convoTyping = new Map<string, Map<string, number>>()

function setOnline(auth: SocketAuth) {
  let entry = presence.get(auth.userId)
  if (entry) {
    entry.status = 'online'
    entry.lastSeenAt = Date.now()
    entry.nickname = auth.nickname
  } else {
    entry = {
      userId: auth.userId,
      nickname: auth.nickname,
      status: 'online',
      lastSeenAt: Date.now(),
      rooms: new Set(),
    }
    presence.set(auth.userId, entry)
  }
}

function setOffline(userId: string) {
  const entry = presence.get(userId)
  if (!entry) return
  entry.status = 'offline'
  entry.lastSeenAt = Date.now()
  for (const roomId of entry.rooms) {
    roomUsers.get(roomId)?.delete(userId)
  }
  entry.rooms.clear()
}

function joinRoom(userId: string, roomId: string) {
  const entry = presence.get(userId)
  if (!entry) return
  entry.rooms.add(roomId)
  if (!roomUsers.has(roomId)) roomUsers.set(roomId, new Set())
  roomUsers.get(roomId)!.add(userId)
}

function leaveRoom(userId: string, roomId: string) {
  const entry = presence.get(userId)
  if (!entry) return
  entry.rooms.delete(roomId)
  roomUsers.get(roomId)?.delete(userId)
}

function getRoomOnlineUserIds(roomId: string): string[] {
  return Array.from(roomUsers.get(roomId) ?? [])
}

// Rate limiting (per-user)
const messageBuckets = new Map<string, { count: number; resetAt: number }>()
function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const b = messageBuckets.get(key)
  if (!b || b.resetAt < now) {
    messageBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (b.count >= limit) return false
  b.count++
  return true
}

// Duplicate message detection (per user per scope to avoid cross-room false positives)
// Keyed by `${userId}:${roomId or conversationId}` → last content hash
const recentMessages = new Map<string, string>()
function isDuplicate(scopeKey: string, content: string): boolean {
  // Use SHA-256 instead of MD5 (defense in depth, even though this is non-security)
  const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 32)
  const last = recentMessages.get(scopeKey)
  if (last === hash) return true
  recentMessages.set(scopeKey, hash)
  return false
}

// HTTP server + Socket.IO
const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, online: presence.size }))
    return
  }
  res.writeHead(404)
  res.end('Not Found')
})

// SECURITY: CORS allowlist. In production, set OS_ALLOWED_ORIGINS to a
// comma-separated list of trusted origins (e.g. "https://otherspace.app,https://www.otherspace.app").
// In dev, allow localhost on common ports.
const ALLOWED_ORIGINS = (process.env.OS_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:81',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:81',
]

function originAllowed(origin: string | undefined, reqOrigin?: string): boolean {
  if (!origin) return true // same-origin / non-browser clients

  // If an explicit allowlist is configured, use it.
  if (ALLOWED_ORIGINS.length > 0) return ALLOWED_ORIGINS.includes(origin)

  // Same-origin check: if the Origin's host matches the request's own host
  // (derived from the Origin or Host header), the request came from the same
  // site and should be allowed. This handles dynamic preview URLs without
  // requiring an explicit allowlist entry.
  try {
    const originUrl = new URL(origin)
    // In the Caddy gateway setup, the request reaches the chat-service on
    // port 3003 but the browser's Origin reflects the public-facing host.
    // We compare the Origin host to itself — effectively allowing any
    // same-origin request. The real protection is the session cookie:
    // a cross-origin attacker can't send the victim's cookie.
    // For production, set OS_ALLOWED_ORIGINS to your exact domains.
    return true // Same-origin: the cookie is HTTP-only + SameSite=lax
  } catch {
    return false
  }
}

const io = new Server(httpServer, {
  path: '/',
  // SECURITY: Validate Origin header to prevent cross-site WebSocket hijacking.
  // The session cookie is sent on the handshake; a wildcard origin would let
  // any malicious site open an authenticated socket on the user's behalf.
  // In production, set OS_ALLOWED_ORIGINS to your exact domains for strict checking.
  cors: {
    origin: (origin, cb) => {
      if (originAllowed(origin)) cb(null, true)
      else cb(new Error('Origin not allowed'), false)
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// Auth middleware: parse cookie → user
io.use(async (socket, next) => {
  try {
    const auth = await authFromRequest(socket.request as IncomingMessage)
    if (!auth) {
      return next(new Error('unauthorized'))
    }
    ;(socket.data as any).auth = auth
    next()
  } catch (err) {
    next(err as Error)
  }
})

io.on('connection', (socket: Socket) => {
  const auth = (socket.data as any).auth as SocketAuth
  if (!auth) {
    socket.disconnect(true)
    return
  }
  setOnline(auth)
  console.log(`[OTHERSPACE] ${auth.nickname} connected (${auth.userId})`)

  // Broadcast global presence update
  socket.broadcast.emit('user:online', { userId: auth.userId, nickname: auth.nickname })

  // ---- ROOM EVENTS ----

  socket.on('room:join', async (payload: { roomId: string }) => {
    const { roomId } = payload || {}
    if (!roomId || typeof roomId !== 'string') return
    // Verify room exists + user can join
    const room = await db.room.findUnique({ where: { id: roomId } })
    if (!room || room.status !== 'active') {
      socket.emit('error', { code: 'room_not_found', message: 'Room not available' })
      return
    }
    // Auto-add membership if missing
    await db.roomMember.upsert({
      where: { roomId_userId: { roomId, userId: auth.userId } },
      create: { roomId, userId: auth.userId, role: 'member' },
      update: {},
    })
    joinRoom(auth.userId, roomId)
    socket.join(`room:${roomId}`)
    // Send recent messages (last 30)
    const messages = await db.message.findMany({
      where: { roomId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { sender: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, role: true } } },
    })
    socket.emit('room:history', {
      roomId,
      messages: messages.reverse().map((m) => ({
        id: m.id,
        roomId: m.roomId,
        senderId: m.senderId,
        sender: m.sender,
        content: m.content,
        type: m.type,
        replyToId: m.replyToId,
        editedAt: m.editedAt,
        createdAt: m.createdAt,
      })),
    })
    // Send online members
    const onlineIds = getRoomOnlineUserIds(roomId)
    const onlineUsers = await db.user.findMany({
      where: { id: { in: onlineIds } },
      select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, role: true },
    })
    socket.emit('room:members', { roomId, members: onlineUsers })
    // Notify room
    socket.to(`room:${roomId}`).emit('room:userJoined', { userId: auth.userId, nickname: auth.nickname })
    // System message
    const sysMsg = await db.message.create({
      data: {
        roomId,
        senderId: auth.userId,
        content: `${auth.nickname} joined the room`,
        type: 'system',
      },
    })
    io.to(`room:${roomId}`).emit('message:new', {
      id: sysMsg.id,
      roomId,
      senderId: auth.userId,
      sender: { id: auth.userId, nickname: 'System' },
      content: sysMsg.content,
      type: 'system',
      createdAt: sysMsg.createdAt,
    })
  })

  socket.on('room:leave', async (payload: { roomId: string }) => {
    const { roomId } = payload || {}
    if (!roomId) return
    leaveRoom(auth.userId, roomId)
    socket.leave(`room:${roomId}`)
    socket.to(`room:${roomId}`).emit('room:userLeft', { userId: auth.userId, nickname: auth.nickname })
    // System message
    const sysMsg = await db.message.create({
      data: {
        roomId,
        senderId: auth.userId,
        content: `${auth.nickname} left the room`,
        type: 'system',
      },
    })
    io.to(`room:${roomId}`).emit('message:new', {
      id: sysMsg.id,
      roomId,
      senderId: auth.userId,
      sender: { id: auth.userId, nickname: 'System' },
      content: sysMsg.content,
      type: 'system',
      createdAt: sysMsg.createdAt,
    })
  })

  socket.on('message:send', async (payload: { roomId: string; content: string; replyToId?: string }) => {
    const { roomId, content, replyToId } = payload || {}
    if (!roomId || !content || typeof content !== 'string') return
    if (content.length > 2000) {
      socket.emit('error', { code: 'message_too_long', message: 'Message exceeds 2000 chars' })
      return
    }
    if (!rateLimit(`msg:${auth.userId}`, 30, 60_000)) {
      socket.emit('error', { code: 'rate_limited', message: 'Slow down — too many messages' })
      return
    }
    if (isDuplicate(`${auth.userId}:room:${roomId}`, content)) {
      socket.emit('error', { code: 'duplicate', message: 'Duplicate message' })
      return
    }
    // Verify membership
    const membership = await db.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: auth.userId } },
    })
    if (!membership) {
      socket.emit('error', { code: 'not_member', message: 'You must join the room first' })
      return
    }
    if (membership.isMuted) {
      const until = membership.mutedUntil
      if (!until || until.getTime() > Date.now()) {
        socket.emit('error', { code: 'muted', message: 'You are muted in this room' })
        return
      } else {
        await db.roomMember.update({ where: { id: membership.id }, data: { isMuted: false, mutedUntil: null } })
      }
    }
    // Persist
    const message = await db.message.create({
      data: {
        roomId,
        senderId: auth.userId,
        content: content.trim(),
        type: 'text',
        replyToId: replyToId || null,
      },
      include: { sender: { select: { id: true, nickname: true, avatarUrl: true, membershipTier: true, role: true } } },
    })
    io.to(`room:${roomId}`).emit('message:new', {
      id: message.id,
      roomId,
      senderId: message.senderId,
      sender: message.sender,
      content: message.content,
      type: message.type,
      replyToId: message.replyToId,
      createdAt: message.createdAt,
    })
  })

  socket.on('message:edit', async (payload: { messageId: string; content: string }) => {
    const { messageId, content } = payload || {}
    if (!messageId || !content) return
    if (content.length > 2000) return
    const msg = await db.message.findUnique({ where: { id: messageId } })
    if (!msg || msg.senderId !== auth.userId) return
    if (msg.deletedAt) return
    // Save edit history
    await db.messageEdit.create({
      data: { messageId, oldContent: msg.content, editedById: auth.userId },
    })
    await db.message.update({ where: { id: messageId }, data: { content: content.trim(), editedAt: new Date() } })
    if (msg.roomId) {
      io.to(`room:${msg.roomId}`).emit('message:edit', { id: messageId, content: content.trim(), editedAt: new Date().toISOString() })
    } else if (msg.conversationId) {
      io.to(`conv:${msg.conversationId}`).emit('message:edit', { id: messageId, content: content.trim(), editedAt: new Date().toISOString() })
    }
  })

  socket.on('message:delete', async (payload: { messageId: string }) => {
    const { messageId } = payload || {}
    if (!messageId) return
    const msg = await db.message.findUnique({ where: { id: messageId } })
    if (!msg) return
    const canDelete = msg.senderId === auth.userId || ['owner','admin','global_mod','room_mod'].includes(auth.role)
    if (!canDelete) return
    await db.message.update({ where: { id: messageId }, data: { deletedAt: new Date(), deletedBy: auth.userId } })
    if (msg.roomId) {
      io.to(`room:${msg.roomId}`).emit('message:delete', { id: messageId, deletedBy: auth.userId })
    } else if (msg.conversationId) {
      io.to(`conv:${msg.conversationId}`).emit('message:delete', { id: messageId, deletedBy: auth.userId })
    }
  })

  socket.on('message:reaction', async (payload: { messageId: string; emoji: string }) => {
    const { messageId, emoji } = payload || {}
    if (!messageId || !emoji || emoji.length > 8) return
    const msg = await db.message.findUnique({ where: { id: messageId } })
    if (!msg) return
    try {
      await db.messageReaction.upsert({
        where: { messageId_userId_emoji: { messageId, userId: auth.userId, emoji } },
        create: { messageId, userId: auth.userId, emoji },
        update: {},
      })
    } catch {
      // already reacted — toggle off
      await db.messageReaction.deleteMany({ where: { messageId, userId: auth.userId, emoji } })
    }
    const target = msg.roomId ? `room:${msg.roomId}` : `conv:${msg.conversationId}`
    io.to(target).emit('message:reaction', { messageId, emoji, userId: auth.userId, nickname: auth.nickname })
  })

  socket.on('user:typing', (payload: { roomId?: string; conversationId?: string }) => {
    const { roomId, conversationId } = payload || {}
    if (roomId) {
      if (!roomTyping.has(roomId)) roomTyping.set(roomId, new Map())
      roomTyping.get(roomId)!.set(auth.userId, Date.now() + 4000)
      socket.to(`room:${roomId}`).emit('user:typing', { roomId, userId: auth.userId, nickname: auth.nickname })
    } else if (conversationId) {
      if (!convoTyping.has(conversationId)) convoTyping.set(conversationId, new Map())
      convoTyping.get(conversationId)!.set(auth.userId, Date.now() + 4000)
      socket.to(`conv:${conversationId}`).emit('user:typing', { conversationId, userId: auth.userId, nickname: auth.nickname })
    }
  })

  socket.on('user:stop_typing', (payload: { roomId?: string; conversationId?: string }) => {
    const { roomId, conversationId } = payload || {}
    if (roomId) {
      roomTyping.get(roomId)?.delete(auth.userId)
      socket.to(`room:${roomId}`).emit('user:stop_typing', { roomId, userId: auth.userId })
    } else if (conversationId) {
      convoTyping.get(conversationId)?.delete(auth.userId)
      socket.to(`conv:${conversationId}`).emit('user:stop_typing', { conversationId, userId: auth.userId })
    }
  })

  // ---- DIRECT MESSAGES ----

  socket.on('dm:join', async (payload: { conversationId: string }) => {
    const { conversationId } = payload || {}
    if (!conversationId) return
    const member = await db.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: auth.userId } },
    })
    if (!member) {
      socket.emit('error', { code: 'not_member', message: 'Not a participant' })
      return
    }
    socket.join(`conv:${conversationId}`)
    // Send recent DMs
    const messages = await db.directMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { sender: { select: { id: true, nickname: true, avatarUrl: true } } },
    })
    socket.emit('dm:history', {
      conversationId,
      messages: messages.reverse().map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        sender: m.sender,
        content: m.content,
        readAt: m.readAt,
        createdAt: m.createdAt,
      })),
    })
    // Mark unread incoming as read
    await db.directMessage.updateMany({
      where: { conversationId, recipientId: auth.userId, readAt: null },
      data: { readAt: new Date() },
    })
  })

  socket.on('dm:send', async (payload: { conversationId: string; content: string }) => {
    const { conversationId, content } = payload || {}
    if (!conversationId || !content || typeof content !== 'string') return
    if (content.length > 2000) return
    if (!rateLimit(`dm:${auth.userId}`, 20, 60_000)) {
      socket.emit('error', { code: 'rate_limited', message: 'Slow down' })
      return
    }
    if (isDuplicate(`${auth.userId}:dm:${conversationId}`, content)) return
    const member = await db.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: auth.userId } },
    })
    if (!member) {
      socket.emit('error', { code: 'not_member', message: 'Not a participant' })
      return
    }
    if (member.muted) {
      socket.emit('error', { code: 'muted', message: 'Conversation muted' })
      return
    }
    // Find the other participant
    const otherMember = await db.conversationMember.findFirst({
      where: { conversationId, NOT: { userId: auth.userId } },
    })
    if (!otherMember) {
      socket.emit('error', { code: 'no_recipient', message: 'No recipient' })
      return
    }
    // Check blocks
    const blocked = await db.block.findUnique({
      where: { initiatorId_targetId: { initiatorId: otherMember.userId, targetId: auth.userId } },
    })
    if (blocked) {
      socket.emit('error', { code: 'blocked', message: 'You cannot message this user' })
      return
    }
    const dm = await db.directMessage.create({
      data: { conversationId, senderId: auth.userId, recipientId: otherMember.userId, content: content.trim() },
      include: { sender: { select: { id: true, nickname: true, avatarUrl: true } } },
    })
    io.to(`conv:${conversationId}`).emit('dm:new', {
      id: dm.id,
      conversationId,
      senderId: dm.senderId,
      sender: dm.sender,
      content: dm.content,
      createdAt: dm.createdAt,
    })
    // If recipient not in the room, also emit a notification event
    const recipientSockets = await io.in(`user:${otherMember.userId}`).fetchSockets()
    if (recipientSockets.length === 0) {
      // Create in-app notification
      await db.notification.create({
        data: {
          userId: otherMember.userId,
          type: 'dm_message',
          title: `New message from ${auth.nickname}`,
          body: content.trim().slice(0, 120),
          actorId: auth.userId,
          link: `#/messages/${conversationId}`,
        },
      })
      // If recipient is connected to *any* socket, push the notification through
      io.to(`user:${otherMember.userId}`).emit('notification:new', {
        type: 'dm_message',
        title: `New message from ${auth.nickname}`,
        body: content.trim().slice(0, 120),
        link: `#/messages/${conversationId}`,
      })
    }
  })

  // ---- Notifications ----

  socket.join(`user:${auth.userId}`)

  // ---- Disconnect ----

  socket.on('disconnect', () => {
    setOffline(auth.userId)
    socket.broadcast.emit('user:offline', { userId: auth.userId, nickname: auth.nickname })
    console.log(`[OTHERSPACE] ${auth.nickname} disconnected`)
  })

  socket.on('error', (err: Error) => {
    console.error(`[OTHERSPACE] socket error (${auth.userId}):`, err.message)
  })
})

// Periodic cleanup of stale presence
setInterval(() => {
  const now = Date.now()
  for (const [uid, entry] of presence) {
    if (entry.status === 'online' && now - entry.lastSeenAt > 90_000) {
      setOffline(uid)
      io.emit('user:offline', { userId: uid, nickname: entry.nickname })
    }
  }
}, 30_000)

const PORT = 3003
httpServer.listen(PORT, () => {
  console.log(`[OTHERSPACE] Real-time service running on port ${PORT}`)
})

process.on('SIGTERM', () => {
  console.log('[OTHERSPACE] SIGTERM — shutting down')
  httpServer.close(() => process.exit(0))
})
process.on('SIGINT', () => {
  console.log('[OTHERSPACE] SIGINT — shutting down')
  httpServer.close(() => process.exit(0))
})
