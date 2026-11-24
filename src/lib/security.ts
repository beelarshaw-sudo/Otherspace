/**
 * OTHERSPACE - Security utilities
 *
 * Helpers for CSRF protection, origin validation, and request hardening.
 * Used by API routes to verify that state-changing requests originate
 * from the legitimate platform host.
 */
import { NextRequest } from 'next/server'

/**
 * Allowed origins for cross-site requests.
 * In production, set OS_ALLOWED_ORIGINS to a comma-separated list.
 */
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

/**
 * Verify the Origin or Referer header matches the platform's own host.
 * SameSite=lax cookies block most cross-site state-changing requests,
 * but this is defense-in-depth against CSRF (especially for top-level
 * navigations and WebSocket handshakes).
 *
 * Returns true if the request is same-origin or from an allowed origin.
 */
export function isAllowedOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  const referer = req.headers.get('referer')

  // If no Origin/Referer header, it's either same-origin (browsers always
  // send Origin on cross-site POST/fetch) or a non-browser client. SameSite
  // cookies protect the browser path; non-browser clients can't send cookies.
  // Allow it but rely on the session cookie check downstream.
  if (!origin && !referer) return true

  const candidates: string[] = []
  if (origin) candidates.push(origin)
  if (referer) {
    try {
      const parsed = new URL(referer)
      candidates.push(`${parsed.protocol}//${parsed.host}`)
    } catch {
      // malformed referer — reject to be safe
      return false
    }
  }

  if (ALLOWED_ORIGINS.length > 0) {
    return candidates.every((c) => ALLOWED_ORIGINS.includes(c))
  }

  // Dev fallback
  if (process.env.NODE_ENV !== 'production') {
    return candidates.every((c) =>
      DEV_ORIGINS.includes(c) ||
      c.startsWith('http://localhost:') ||
      c.startsWith('http://127.0.0.1:')
    )
  }

  // Production with no allowlist configured: reject cross-origin.
  return false
}

/**
 * CSRF guard for state-changing routes (POST/PATCH/DELETE).
 * Returns an error Response if the origin is not allowed.
 */
export function csrfGuard(req: NextRequest): { ok: true } | { ok: false; response: Response } {
  if (isAllowedOrigin(req)) return { ok: true }
  return {
    ok: false,
    response: new Response(
      JSON.stringify({ error: 'Cross-origin request blocked' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } },
    ),
  }
}
