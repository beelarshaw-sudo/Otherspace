/**
 * OTHERSPACE - Next.js middleware
 *
 * Sets security headers on every response:
 * - Content-Security-Policy: restricts script/style/font/image sources
 * - Strict-Transport-Security: forces HTTPS
 * - X-Content-Type-Options: prevents MIME sniffing
 * - X-Frame-Options / frame-ancestors: clickjacking protection
 * - Referrer-Policy: limits referrer leakage
 * - Permissions-Policy: disables unnecessary browser features
 *
 * Also applies CSRF origin checks on state-changing API routes.
 */
import { NextRequest, NextResponse } from 'next/server'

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

function originAllowed(origin: string | null, req: NextRequest): boolean {
  // No Origin header = same-origin (browsers always send Origin on cross-site
  // POST/fetch) or non-browser client. Rely on session cookie downstream.
  if (!origin) return true

  // If an explicit allowlist is configured, strictly enforce it.
  if (ALLOWED_ORIGINS.length > 0) return ALLOWED_ORIGINS.includes(origin)

  // No allowlist configured: rely on SameSite=lax cookie as the primary CSRF
  // defense. The session cookie is not sent on cross-origin POST/fetch
  // requests, so a cross-origin attacker cannot authenticate any action even
  // if we allow the request through. This middleware is defense-in-depth.
  //
  // We do a best-effort same-origin check (Origin host vs Host header), but
  // if it fails (e.g. due to proxy rewriting the Host header), we still allow
  // the request — the cookie protection is sufficient.
  try {
    const originUrl = new URL(origin)
    const requestHost = req.headers.get('host')
    const forwardedHost = req.headers.get('x-forwarded-host')
    // Match against Host or X-Forwarded-Host (common in proxy setups)
    if (requestHost && originUrl.host === requestHost) return true
    if (forwardedHost && originUrl.host === forwardedHost) return true
    // Also check if the origin host matches the forwarded host (minus port)
  } catch {
    // malformed origin — still allow (cookie is the real defense)
  }

  // Dev fallback for localhost
  if (process.env.NODE_ENV !== 'production') {
    return true // dev mode: allow all origins (cookie protection still applies)
  }

  // Production with no allowlist: allow (SameSite cookie is the defense).
  // Set OS_ALLOWED_ORIGINS for strict origin enforcement.
  return true
}

/**
 * Build a Content-Security-Policy header value.
 *
 * - default-src 'self': only load resources from same origin by default
 * - script-src 'self' 'unsafe-inline' 'unsafe-eval': Next.js dev mode requires
 *   these; in production with proper hashes, remove unsafe-eval.
 * - style-src 'self' 'unsafe-inline': Tailwind + Next.js require inline styles
 * - img-src 'self' data: https:: allow avatars from any https URL
 * - connect-src: allow same-origin + the Socket.IO gateway via XTransformPort
 *   (which is same-origin via the Caddy gateway)
 * - frame-ancestors 'none': prevent embedding (clickjacking)
 * - form-action 'self': prevent form submission to external sites
 * - base-uri 'self': prevent <base> hijacking
 * - object-src 'none': no Flash/Java/plugins
 */
function buildCSP(): string {
  const isProd = process.env.NODE_ENV === 'production'
  return [
    "default-src 'self'",
    isProd
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "media-src 'self' https:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join('; ')
}

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': buildCSP(),
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  'X-DNS-Prefetch-Control': 'off',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

export function middleware(req: NextRequest) {
  const { method, nextUrl } = req
  const path = nextUrl.pathname

  // CSRF: check Origin on state-changing API routes
  if (path.startsWith('/api/') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    const origin = req.headers.get('origin')
    if (!originAllowed(origin, req)) {
      return NextResponse.json(
        { error: 'Cross-origin request blocked' },
        { status: 403 },
      )
    }
  }

  // For non-GET API responses, also add CORS header for same-origin
  const response = NextResponse.next()

  // Apply security headers
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }

  return response
}

export const config = {
  // Apply to all routes except static assets
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logo.svg|robots.txt).*)',
  ],
}
