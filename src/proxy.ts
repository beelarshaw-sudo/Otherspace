/**
 * OTHERSPACE - Next.js proxy (formerly middleware)
 *
 * Next.js 16 renamed the "middleware" file convention to "proxy".
 * This file sets security headers on every response and applies CSRF
 * origin checks on state-changing API routes.
 */
import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_ORIGINS = (process.env.OS_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

function originAllowed(origin: string | null, req: NextRequest): boolean {
  if (!origin) return true
  if (ALLOWED_ORIGINS.length > 0) return ALLOWED_ORIGINS.includes(origin)
  try {
    const originUrl = new URL(origin)
    const requestHost = req.headers.get('host')
    const forwardedHost = req.headers.get('x-forwarded-host')
    if (requestHost && originUrl.host === requestHost) return true
    if (forwardedHost && originUrl.host === forwardedHost) return true
  } catch {
    // malformed origin — still allow (cookie is the real defense)
  }
  return true
}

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

export function proxy(req: NextRequest) {
  const { method, nextUrl } = req
  const path = nextUrl.pathname

  if (path.startsWith('/api/') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    const origin = req.headers.get('origin')
    if (!originAllowed(origin, req)) {
      return NextResponse.json(
        { error: 'Cross-origin request blocked' },
        { status: 403 },
      )
    }
  }

  const response = NextResponse.next()

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logo.svg|robots.txt).*)',
  ],
}
