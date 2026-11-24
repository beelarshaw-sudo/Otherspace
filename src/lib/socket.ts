/**
 * OTHERSPACE - Socket.IO client (singleton).
 *
 * Connects to the OTHERSPACE real-time gateway on port 3003 via the
 * Caddy gateway using XTransformPort. Reconnection + session auth.
 */
import { io, type Socket } from 'socket.io-client'

let socket: Socket | null = null

export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null
  if (socket) return socket
  try {
    console.log('[OTHERSPACE] initializing socket.io client → /?XTransformPort=3003')
    socket = io('/?XTransformPort=3003', {
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
      timeout: 30000,
      upgrade: true,
      rememberUpgrade: true,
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
      // Keep error logs in all environments for debugging connectivity issues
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
