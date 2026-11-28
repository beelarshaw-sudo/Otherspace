/**
 * OTHERSPACE - Server-side authentication utilities
 * Guest sessions + optional registered accounts.
 */
import crypto from 'crypto'
import { cookies } from 'next/headers'
import { db } from './db'

const SESSION_COOKIE = 'os_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 // 24 hours absolute expiry
const SESSION_IDLE_TIMEOUT_MS = 1000 * 60 * 30 // 30 minutes idle timeout
const TOKEN_BYTES = 32 // 256 bits of entropy

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

/** Generate a cryptographically secure session token */
export function generateSessionToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString('hex')
}

/** Normalize nickname: lowercase + trim + collapse internal whitespace */
export function normalizeNickname(nick: string): string {
  return nick.trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFKC')
}

/** Reserved system names that cannot be claimed */
export const RESERVED_NICKNAMES = new Set([
  'admin', 'administrator', 'moderator', 'mod', 'system', 'otherspace',
  'official', 'staff', 'support', 'help', 'owner', 'root', 'sysop',
  'everyone', 'all', 'announce', 'announcement', 'bot', 'service',
  'team', 'security', 'verified', 'dev', 'developer', 'founder',
])

const PROHIBITED_PATTERNS = [
  /[anon\d]{4,}/i,
  /^guest\d+$/i,
  /(n\s*[i1l|]\s*g\s*g\s*e\s*r)/i,
  /(f\s*u\s*c\s*k)/i,
  /(s\s*h\s*i\s*t)/i,
  /(\b(a\s*s\s*s)\b)/i,
]

/** Nickname validation */
export interface NicknameValidation {
  ok: boolean
  error?: string
}

export function validateNickname(nick: string): NicknameValidation {
  if (!nick || typeof nick !== 'string') {
    return { ok: false, error: 'Nickname is required' }
  }
  const trimmed = nick.trim()
  if (trimmed.length < 3) {
    return { ok: false, error: 'Nickname must be at least 3 characters' }
  }
  if (trimmed.length > 20) {
    return { ok: false, error: 'Nickname must be 20 characters or fewer' }
  }
  if (!/^[\p{L}\p{N}._-]+$/u.test(trimmed)) {
    return { ok: false, error: 'Only letters, numbers, . _ and - are allowed' }
  }
  const normalized = normalizeNickname(trimmed)
  if (RESERVED_NICKNAMES.has(normalized)) {
    return { ok: false, error: 'This nickname is reserved by the system' }
  }
  for (const pat of PROHIBITED_PATTERNS) {
    if (pat.test(normalized)) {
      return { ok: false, error: 'This nickname contains prohibited content' }
    }
  }
  // Prevent visually deceptive all-digit names
  if (/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'Nickname cannot be all numbers' }
  }
  return { ok: true }
}

/** Generate a random friendly nickname */
const RANDOM_ADJECTIVES = [
  'quiet', 'bright', 'cosmic', 'silent', 'lunar', 'amber', 'velvet', 'mystic',
  'frost', 'solar', 'drift', 'ember', 'azure', 'crimson', 'silver', 'cobalt',
  'glow', 'echo', 'mist', 'storm', 'wild', 'calm', 'swift', 'bright',
]
const RANDOM_NOUNS = [
  'fox', 'wave', 'echo', 'comet', 'pine', 'river', 'stone', 'spark',
  'raven', 'moon', 'star', 'wind', 'cloud', 'fire', 'leaf', 'dusk',
  'crow', 'jay', 'wolf', 'bear', 'lynx', 'hart', 'owl', 'wren',
]

export function generateRandomNickname(): string {
  const adj = RANDOM_ADJECTIVES[Math.floor(Math.random() * RANDOM_ADJECTIVES.length)]
  const noun = RANDOM_NOUNS[Math.floor(Math.random() * RANDOM_NOUNS.length)]
  const num = Math.floor(Math.random() * 900 + 100)
  return `${adj}_${noun}${num}`
}

/** Create a guest session for a user */
export async function createGuestSession(userId: string, request?: Request): Promise<string> {
  const token = generateSessionToken()
  const tokenHash = sha256(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  const userAgent = request?.headers.get('user-agent') ?? undefined
  const forwarded = request?.headers.get('x-forwarded-for')
  const ipAddress = forwarded ? forwarded.split(',')[0].trim() : undefined

  await db.guestSession.create({
    data: {
      userId,
      token: tokenHash,
      userAgent,
      ipAddress,
      expiresAt,
    },
  })
  return token
}

/** Set the session cookie on the response */
export async function setSessionCookie(token: string) {
  const store = await cookies()
  // In production with a separate chat-service (NEXT_PUBLIC_SOCKET_URL set),
  // the Socket.IO connection is cross-origin, so we need SameSite=None to
  // allow the cookie to be sent to the chat-service on Railway/Render.
  // In the sandbox (same-origin via Caddy), SameSite=lax is sufficient.
  const isCrossOrigin = !!process.env.NEXT_PUBLIC_SOCKET_URL
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: isCrossOrigin ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
}

/** Clear the session cookie */
export async function clearSessionCookie() {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

/** Read raw token from cookie */
export async function readSessionCookie(): Promise<string | undefined> {
  const store = await cookies()
  return store.get(SESSION_COOKIE)?.value
}

/** Validate session and return user; revokes expired/idle sessions */
export async function getSessionUser(request?: Request) {
  const token = await readSessionCookie()
  if (!token) return null
  const tokenHash = sha256(token)
  const session = await db.guestSession.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  })
  if (!session) return null
  if (session.revokedAt) return null
  // Absolute expiry
  if (session.expiresAt.getTime() < Date.now()) {
    await db.guestSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
    return null
  }
  // Idle timeout: if the session hasn't been used in SESSION_IDLE_TIMEOUT_MS, revoke it
  const idleMs = Date.now() - session.lastUsedAt.getTime()
  if (idleMs > SESSION_IDLE_TIMEOUT_MS) {
    await db.guestSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
    return null
  }
  // Check user status
  if (session.user.status === 'banned' || session.user.status === 'deleted') {
    return null
  }
  if (session.user.status === 'suspended') {
    const until = session.user.statusUntil
    if (until && until.getTime() < Date.now()) {
      await db.user.update({
        where: { id: session.user.id },
        data: { status: 'active', statusUntil: null, statusReason: null },
      })
    } else {
      return { user: session.user, suspended: true }
    }
  }
  // Bump lastSeenAt + lastUsedAt (throttle to avoid 2 writes per request on hot paths)
  const now = new Date()
  // Only update if lastUsedAt is > 60s old to reduce DB write amplification
  if (now.getTime() - session.lastUsedAt.getTime() > 60_000) {
    await db.user.update({
      where: { id: session.user.id },
      data: { lastSeenAt: now },
    })
    await db.guestSession.update({
      where: { id: session.id },
      data: { lastUsedAt: now },
    })
  }
  return { user: session.user, suspended: false }
}

/** Revoke a session by token (logout current) */
export async function revokeCurrentSession() {
  const token = await readSessionCookie()
  if (!token) return
  const tokenHash = sha256(token)
  await db.guestSession.updateMany({
    where: { token: tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  })
  await clearSessionCookie()
}

/** Validate session by token string (for socket auth) */
export async function getUserFromToken(token: string) {
  if (!token) return null
  const tokenHash = sha256(token)
  const session = await db.guestSession.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  })
  if (!session) return null
  if (session.revokedAt) return null
  if (session.expiresAt.getTime() < Date.now()) return null
  if (session.user.status === 'banned' || session.user.status === 'deleted') return null
  return session.user
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE
