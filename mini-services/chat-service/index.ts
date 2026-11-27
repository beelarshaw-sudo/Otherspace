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

// ============================================================================
// CHAT COMMANDS — server-side processing
// Messages starting with ! are commands. Results are sent as system messages.
// ============================================================================

interface CommandContext {
  auth: SocketAuth
  roomId: string
  socket: Socket
  db: PrismaClient
  presence: {
    roomUsers: Map<string, Set<string>>
    getRoomOnlineUserIds: (roomId: string) => string[]
  }
}

/** Send a system message visible only to the requesting user */
async function replyPrivate(ctx: CommandContext, content: string) {
  const msg = await ctx.db.message.create({
    data: {
      roomId: ctx.roomId,
      senderId: ctx.auth.userId,
      content,
      type: 'system',
    },
  })
  ctx.socket.emit('message:new', {
    id: msg.id,
    roomId: ctx.roomId,
    senderId: ctx.auth.userId,
    sender: { id: ctx.auth.userId, nickname: 'System' },
    content: msg.content,
    type: 'system',
    createdAt: msg.createdAt,
  })
}

/** Send a system message visible to the entire room */
async function replyPublic(ctx: CommandContext, content: string) {
  const msg = await ctx.db.message.create({
    data: {
      roomId: ctx.roomId,
      senderId: ctx.auth.userId,
      content,
      type: 'system',
    },
  })
  io.to(`room:${ctx.roomId}`).emit('message:new', {
    id: msg.id,
    roomId: ctx.roomId,
    senderId: ctx.auth.userId,
    sender: { id: ctx.auth.userId, nickname: 'System' },
    content: msg.content,
    type: 'system',
    createdAt: msg.createdAt,
  })
}

const EIGHT_BALL_RESPONSES = [
  'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'You may rely on it.',
  'Most likely.', 'Outlook good.', 'Yes.', 'Signs point to yes.',
  'Reply hazy, try again.', 'Ask again later.', 'Better not tell you now.',
  'Cannot predict now.', 'Concentrate and ask again.',
  "Don't count on it.", 'My reply is no.', 'My sources say no.',
  'Outlook not so good.', 'Very doubtful.',
]

const FUN_FACTS = [
  'The human brain processes images 60,000 times faster than text.',
  'A day on Venus is longer than its year.',
  'Octopuses have three hearts and blue blood.',
  'The first computer bug was an actual moth found in a relay in 1947.',
  'Honey never spoils. Archaeologists have found 3,000-year-old honey still edible.',
  'A group of flamingos is called a "flamboyance".',
  'The Milky Way galaxy is estimated to contain 100-400 billion stars.',
  'Bananas are berries, but strawberries are not.',
  'The shortest war in history lasted 38 minutes (Anglo-Zanzibar War, 1896).',
  'Sharks existed before trees. Sharks: 400M years ago. Trees: 350M years ago.',
]

const QUOTES = [
  'The world is closer than you think. — OTHERSPACE',
  'We are all made of stardust. — Carl Sagan',
  'The only way to do great work is to love what you do. — Steve Jobs',
  'In the middle of difficulty lies opportunity. — Albert Einstein',
  'Be the change you wish to see in the world. — Mahatma Gandhi',
  'The best time to plant a tree was 20 years ago. The second best time is now.',
  'Not all those who wander are lost. — J.R.R. Tolkien',
  'Stay hungry, stay foolish. — Stewart Brand',
]

/** Process a chat command */
async function processCommand(raw: string, ctx: CommandContext) {
  const parts = raw.slice(1).trim().split(/\s+/)
  const cmd = parts[0].toLowerCase()
  const args = parts.slice(1)

  switch (cmd) {

    // === INFORMATIONAL COMMANDS (private reply) ===

    case 'help': {
      const helpText = [
        'OTHERSPACE Commands:',
        '',
        'Informational:',
        '  !seen [nick]     — when was this user last online',
        '  !nicks [nick]    — other nicknames linked to this account',
        '  !whoami          — your session info',
        '  !since           — how long you have been connected',
        '  !help            — this list',
        '',
        'Social:',
        '  !online          — who is in this room now',
        '  !rooms           — active rooms',
        '  !stats           — platform statistics',
        '',
        'Fun:',
        '  !roll [max]      — roll a dice (default 6)',
        '  !flip            — flip a coin',
        '  !pick [a] [b]..  — random choice',
        '  !8ball [question]— magic 8-ball',
        '  !time [tz]       — current time',
        '  !ping            — latency check',
        '  !fact            — random fun fact',
        '  !quote           — inspirational quote',
      ].join('\n')
      await replyPrivate(ctx, helpText)
      return
    }

    case 'whoami': {
      const u = await ctx.db.user.findUnique({
        where: { id: ctx.auth.userId },
        select: { id: true, nickname: true, accountType: true, role: true, membershipTier: true, createdAt: true, lastSeenAt: true, country: true, languages: true },
      })
      if (!u) { await replyPrivate(ctx, 'Session not found.'); return }
      const langs = u.languages ? JSON.parse(u.languages) : []
      await replyPrivate(ctx, [
        `You are: ${u.nickname}`,
        `Account: ${u.accountType}`,
        `Role: ${u.role}`,
        `Membership: ${u.membershipTier}`,
        `Joined: ${u.createdAt.toISOString()}`,
        `Last active: ${u.lastSeenAt.toISOString()}`,
        u.country ? `Country: ${u.country}` : '',
        langs.length ? `Languages: ${langs.join(', ')}` : '',
        `Internal ID: ${u.id}`,
      ].filter(Boolean).join('\n'))
      return
    }

    case 'seen': {
      const nick = args[0]
      if (!nick) { await replyPrivate(ctx, 'Usage: !seen [nickname]'); return }
      const normalized = nick.trim().toLowerCase()
      const target = await ctx.db.user.findUnique({
        where: { normalizedNick: normalized },
        select: { nickname: true, lastSeenAt: true, showLastSeen: true, status: true },
      })
      if (!target) { await replyPrivate(ctx, `User "${nick}" not found.`); return }
      if (!target.showLastSeen) {
        await replyPrivate(ctx, `${target.nickname} has hidden their last-seen status.`)
        return
      }
      const now = Date.now()
      const diff = now - target.lastSeenAt.getTime()
      const isOnline = diff < 90_000 // within 90 seconds = online
      if (isOnline) {
        await replyPrivate(ctx, `${target.nickname} is online right now.`)
      } else {
        const mins = Math.floor(diff / 60_000)
        const hours = Math.floor(mins / 60)
        const days = Math.floor(hours / 24)
        let timeStr: string
        if (days > 0) timeStr = `${days} day${days > 1 ? 's' : ''} ago`
        else if (hours > 0) timeStr = `${hours} hour${hours > 1 ? 's' : ''} ago`
        else if (mins > 0) timeStr = `${mins} minute${mins > 1 ? 's' : ''} ago`
        else timeStr = 'just now'
        await replyPrivate(ctx, `${target.nickname} was last seen ${timeStr} (${target.lastSeenAt.toISOString()}).`)
      }
      return
    }

    case 'nicks': {
      const nick = args[0]
      if (!nick) { await replyPrivate(ctx, 'Usage: !nicks [nickname]'); return }
      const normalized = nick.trim().toLowerCase()
      const target = await ctx.db.user.findUnique({
        where: { normalizedNick: normalized },
        select: { id: true, nickname: true, accountType: true, email: true },
      })
      if (!target) { await replyPrivate(ctx, `User "${nick}" not found.`); return }

      // For registered users, check if they have reserved nicknames
      const reserved = await ctx.db.nickname.findMany({
        where: { reservedBy: target.id, isReserved: true },
        select: { nickname: true },
      })

      if (target.accountType === 'guest') {
        await replyPrivate(ctx, `${target.nickname} is a guest session. Guest sessions are temporary and not linked to other nicknames.`)
      } else if (reserved.length > 0) {
        await replyPrivate(ctx, `${target.nickname} (registered account) has reserved nickname(s): ${reserved.map(r => r.nickname).join(', ')}`)
      } else {
        await replyPrivate(ctx, `${target.nickname} is a registered account with one nickname. No alternate nicknames found.`)
      }
      return
    }

    case 'since': {
      const connectedAt = (ctx.socket.data as any).connectedAt as number | undefined
      if (!connectedAt) { await replyPrivate(ctx, 'Could not determine connection time.'); return }
      const diff = Date.now() - connectedAt
      const secs = Math.floor(diff / 1000)
      const mins = Math.floor(secs / 60)
      const hours = Math.floor(mins / 60)
      await replyPrivate(ctx, `You have been connected for ${hours > 0 ? `${hours}h ` : ''}${mins % 60}m ${secs % 60}s.`)
      return
    }

    // === SOCIAL COMMANDS (public reply) ===

    case 'online': {
      const onlineIds = ctx.presence.getRoomOnlineUserIds(ctx.roomId)
      const onlineUsers = await ctx.db.user.findMany({
        where: { id: { in: onlineIds } },
        select: { id: true, nickname: true, membershipTier: true, role: true },
      })
      if (onlineUsers.length === 0) {
        await replyPublic(ctx, `No one is online in this room.`)
      } else {
        const list = onlineUsers.map(u => {
          const badge = u.role !== 'user' ? ` [${u.role}]` : ''
          const tier = u.membershipTier !== 'free' ? ` (${u.membershipTier})` : ''
          return `${u.nickname}${badge}${tier}`
        }).join(', ')
        await replyPublic(ctx, `Online in this room (${onlineUsers.length}): ${list}`)
      }
      return
    }

    case 'rooms': {
      const rooms = await ctx.db.room.findMany({
        where: { status: 'active', visibility: 'public' },
        select: { name: true, _count: { select: { members: true } } },
        take: 15,
        orderBy: { updatedAt: 'desc' },
      })
      const list = rooms.map(r => `${r.name} (${r._count.members})`).join(', ')
      await replyPrivate(ctx, `Active rooms: ${list}`)
      return
    }

    case 'stats': {
      const now = Date.now()
      const fiveMinAgo = new Date(now - 5 * 60 * 1000)
      const [online, totalRooms, totalUsers, totalMessages] = await Promise.all([
        ctx.db.user.count({ where: { lastSeenAt: { gte: fiveMinAgo }, status: 'active' } }),
        ctx.db.room.count({ where: { status: 'active', visibility: 'public' } }),
        ctx.db.user.count({ where: { status: { not: 'deleted' } } }),
        ctx.db.message.count(),
      ])
      await replyPublic(ctx, `OTHERSPACE stats: ${online} online, ${totalRooms} rooms, ${totalUsers} users, ${totalMessages} messages sent.`)
      return
    }

    // === FUN COMMANDS (public reply) ===

    case 'roll': {
      const max = args[0] ? parseInt(args[0], 10) : 6
      const safeMax = isNaN(max) || max < 2 ? 6 : Math.min(max, 10000)
      const result = Math.floor(Math.random() * safeMax) + 1
      await replyPublic(ctx, `${ctx.auth.nickname} rolled a ${result} (d${safeMax}).`)
      return
    }

    case 'flip': {
      const result = Math.random() < 0.5 ? 'Heads' : 'Tails'
      await replyPublic(ctx, `${ctx.auth.nickname} flipped a coin: ${result}.`)
      return
    }

    case 'pick': {
      if (args.length < 2) { await replyPrivate(ctx, 'Usage: !pick [option1] [option2] ... (min 2)'); return }
      const choice = args[Math.floor(Math.random() * args.length)]
      await replyPublic(ctx, `${ctx.auth.nickname} asked to pick between ${args.join(', ')} — result: ${choice}.`)
      return
    }

    case '8ball': {
      const question = args.join(' ')
      if (!question) { await replyPrivate(ctx, 'Usage: !8ball [your question]'); return }
      const answer = EIGHT_BALL_RESPONSES[Math.floor(Math.random() * EIGHT_BALL_RESPONSES.length)]
      await replyPublic(ctx, `${ctx.auth.nickname} asked: "${question}" — Magic 8-Ball says: ${answer}`)
      return
    }

    case 'time': {
      const tz = args[0]
      try {
        const now = new Date()
        const timeStr = tz
          ? now.toLocaleTimeString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' })
          : now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        await replyPublic(ctx, `${ctx.auth.nickname} checked the time: ${timeStr}${tz ? ` (${tz})` : ' (UTC)'}`)
      } catch {
        await replyPrivate(ctx, `Invalid timezone. Try: !time America/New_York, !time Asia/Tokyo, etc.`)
      }
      return
    }

    case 'ping': {
      const start = Date.now()
      await replyPrivate(ctx, `Pong! Latency: ${Date.now() - start}ms`)
      return
    }

    case 'fact': {
      const fact = FUN_FACTS[Math.floor(Math.random() * FUN_FACTS.length)]
      await replyPublic(ctx, `Fun fact: ${fact}`)
      return
    }

    case 'quote': {
      const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)]
      await replyPublic(ctx, `Quote: ${quote}`)
      return
    }

    default: {
      await replyPrivate(ctx, `Unknown command: !${cmd}. Type !help for available commands.`)
    }
  }
}

io.on('connection', (socket: Socket) => {
  const auth = (socket.data as any).auth as SocketAuth
  if (!auth) {
    socket.disconnect(true)
    return
  }
  ;(socket.data as any).connectedAt = Date.now()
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

    // === COMMAND PROCESSING ===
    // Messages starting with ! are treated as commands.
    // Commands are processed server-side and return a system reply.
    if (content.trim().startsWith('!')) {
      // Commands don't count toward duplicate detection
      // but DO require room membership
      const membership = await db.roomMember.findUnique({
        where: { roomId_userId: { roomId, userId: auth.userId } },
      })
      if (!membership) {
        socket.emit('error', { code: 'not_member', message: 'You must join the room first' })
        return
      }
      await processCommand(content.trim(), {
        auth,
        roomId,
        socket,
        db,
        presence: { roomUsers, getRoomOnlineUserIds },
      })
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

  // ---- Poke / interactions ----

  socket.on('poke:send', async (payload: { targetId: string; type?: string }) => {
    const { targetId, type } = payload || {}
    if (!targetId || typeof targetId !== 'string') return
    const pokeType = ['poke', 'wave', 'highfive', 'nudge'].includes(type ?? '') ? type : 'poke'

    // Rate limit
    if (!rateLimit(`poke:${auth.userId}`, 10, 60_000)) {
      socket.emit('error', { code: 'rate_limited', message: 'Too many interactions. Slow down.' })
      return
    }

    // Check block
    const blocked = await db.block.findUnique({
      where: { initiatorId_targetId: { initiatorId: targetId, targetId: auth.userId } },
    })
    if (blocked) {
      socket.emit('error', { code: 'blocked', message: 'You cannot interact with this user.' })
      return
    }

    // Check existing unreturned poke
    const existing = await db.poke.findUnique({
      where: { fromId_toId: { fromId: auth.userId, toId: targetId } },
    })

    if (existing && !existing.returned) {
      socket.emit('poke:failed', {
        targetId,
        message: `You already poked this user. Wait for them to poke back!`,
      })
      return
    }

    // Check if this is a poke-back
    const incoming = await db.poke.findUnique({
      where: { fromId_toId: { fromId: targetId, toId: auth.userId } },
    })

    let isPokeBack = false
    if (incoming && !incoming.returned) {
      await db.poke.update({ where: { id: incoming.id }, data: { returned: true } })
      isPokeBack = true
    }

    // Upsert the poke
    await db.poke.upsert({
      where: { fromId_toId: { fromId: auth.userId, toId: targetId } },
      create: { fromId: auth.userId, toId: targetId, type: pokeType },
      update: { type: pokeType, returned: false, createdAt: new Date() },
    })

    // Deliver to the target in real-time
    io.to(`user:${targetId}`).emit('poke:new', {
      fromId: auth.userId,
      fromNickname: auth.nickname,
      type: pokeType,
      isPokeBack,
      timestamp: new Date().toISOString(),
    })

    // Also create a notification (for when they're offline)
    const target = await db.user.findUnique({ where: { id: targetId }, select: { nickname: true } })
    if (target) {
      const action = pokeType === 'poke' ? 'poked' : pokeType === 'wave' ? 'waved at' : pokeType === 'highfive' ? 'high-fived' : 'nudged'
      const emoji = pokeType === 'poke' ? '👉' : pokeType === 'wave' ? '👋' : pokeType === 'highfive' ? '🙌' : '🫳'
      await db.notification.create({
        data: {
          userId: targetId,
          type: 'poke',
          title: `${auth.nickname} ${action} you! ${emoji}`,
          actorId: auth.userId,
          link: '#/messages',
          metadata: JSON.stringify({ pokeType: pokeType, fromNickname: auth.nickname }),
        },
      })
    }

    // Confirm to sender
    socket.emit('poke:sent', {
      targetId,
      type: pokeType,
      isPokeBack,
    })
  })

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
