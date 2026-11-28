/**
 * OTHERSPACE - Socket.IO client (singleton).
 *
 * Connection strategy:
 * - In the sandbox/dev environment: connects via the Caddy gateway using
 *   XTransformPort=3003 (same-origin).
 * - In production (Vercel): connects directly to the chat-service URL
 *   specified in NEXT_PUBLIC_SOCKET_URL.
 *
 * The session cookie (os_session) is sent with the connection automatically
 * because:
 * - Sandbox: same-origin via Caddy
 * - Production: Socket.IO sends credentials when `withCredentials: true`
 *   and the cookie is SameSite=lax (sent on the WebSocket handshake)
 */
import { io, type Socket } from 'socket.io-client'

let socket: Socket | null = null

/**
 * Build the Socket.IO connection URL based on the environment.
 *
 * Sandbox/dev: '/?XTransformPort=3003' (same-origin via Caddy gateway)
 * Production:  NEXT_PUBLIC_SOCKET_URL (e.g., 'https://chat.otherspace.app')
 */
function getSocketUrl(): string {
  // Production: use the configured chat-service URL
  const chatServiceUrl = process.env.NEXT_PUBLIC_SOCKET_URL
  if (chatServiceUrl) {
    return chatServiceUrl
  }
  // Sandbox/dev: use the Caddy gateway with XTransformPort
  return '/?XTransformPort=3003'
}

export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null
  if (socket) return socket
  try {
    const url = getSocketUrl()
    const isProd = !!process.env.NEXT_PUBLIC_SOCKET_URL
    console.log(`[OTHERSPACE] initializing socket.io client → ${url}`)

    socket = io(url, {
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
      timeout: 30000,
      upgrade: true,
      rememberUpgrade: true,
      // In production, the chat-service is on a different origin, so we need
      // to send credentials (cookies) cross-origin.
      withCredentials: true,
      auth: (cb) => {
        cb({})
      },
    })

    socket.on('connect', () => {
      if (process.env.NODE_ENV !== 'production') {
        console.log('[OTHERSPACE] socket connected:', socket?.id)
      }
    })
    socket.on('disconnect', (reason) => {
      if (process.env.NODE_ENV !== 'production') {
        console.log('[OTHERSPACE] socket disconnected:', reason)
      }
    })
    socket.on('connect_error', (err) => {
      console.error('[OTHERSPACE] socket connect_error:', err.message)
    })
    return socket
  } catch (err) {
    console.error('[OTHERSPACE] getSocket error:', err)
    return null
  }
}

export function disposeSocket() {
  if (socket) {
    socket.removeAllListeners()
    socket.disconnect()
    socket = null
  }
}
