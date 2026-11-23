/**
 * OTHERSPACE - In-memory rate limiter (Redis replacement for sandbox)
 * Production note: replace with Redis-backed limiter when scaling.
 */
type Bucket = { count: number; resetAt: number }

class RateLimiter {
  private buckets = new Map<string, Bucket>()
  private lastCleanup = Date.now()

  /** Check + consume a token. Returns true if allowed, false if rate-limited. */
  hit(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now()
    if (now - this.lastCleanup > 60_000) {
      this.cleanup(now)
      this.lastCleanup = now
    }
    const existing = this.buckets.get(key)
    if (!existing || existing.resetAt < now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs })
      return true
    }
    if (existing.count >= limit) return false
    existing.count++
    return true
  }

  /** Time until the bucket resets (ms) */
  retryIn(key: string): number {
    const b = this.buckets.get(key)
    if (!b) return 0
    return Math.max(0, b.resetAt - Date.now())
  }

  private cleanup(now: number) {
    for (const [k, b] of this.buckets) {
      if (b.resetAt < now) this.buckets.delete(k)
    }
  }
}

export const rateLimiter = new RateLimiter()

// Predefined limits (per minute unless noted)
export const LIMITS = {
  // Auth
  NICKNAME_CHECK: 30,   // 30 checks/min
  GUEST_ENTER: 5,       // 5 new identities/min/IP
  SESSION_REFRESH: 10,
  // Chat
  MESSAGE_SEND: 30,     // 30 msgs/min/user (per room)
  DM_SEND: 20,
  TYPING: 60,
  // Social
  FRIEND_REQUEST: 10,
  DM_REQUEST: 5,
  REPORT: 5,
  // API
  API_GENERAL: 120,
} as const
