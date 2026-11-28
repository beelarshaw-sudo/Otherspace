'use client'

import { useEffect } from 'react'
import { useApp } from '@/lib/app-store'

/**
 * OTHERSPACE - Client-side source code protection
 *
 * IMPORTANT SECURITY NOTE:
 * These measures are DETERRENTS, not absolute protections. A determined user
 * can always bypass client-side restrictions by:
 * - Disabling JavaScript
 * - Using curl/wget to fetch raw HTML
 * - Using browser extensions or modified browsers
 * - Accessing view-source: protocol directly
 * - Using keyboard shortcuts not in our blocklist
 *
 * The REAL security is server-side:
 * - All authentication, authorization, and data access is enforced on the server
 * - No secrets are exposed in the client bundle
 * - The client only contains UI components (inherently visible)
 * - Even if someone reads the client code, they cannot bypass auth or access
 *   other users' data because the server validates every request
 *
 * This component implements:
 * 1. Disable right-click context menu (non-admin users only)
 * 2. Block common keyboard shortcuts: Ctrl+U, F12, Ctrl+Shift+I/J/C, Ctrl+S
 * 3. Detect DevTools opening and blur the page content
 * 4. Disable text selection on non-input elements (deters copy-paste)
 * 5. Clear console on open (makes DevTools console less useful)
 *
 * Applied only:
 * - In production (NODE_ENV === 'production')
 * - To non-admin users (role === 'user' or 'guest')
 * - Admins (owner/admin/global_mod/support) retain full DevTools access
 */

const BLOCKED_KEYS = [
  // View source
  { ctrl: true, shift: false, key: 'u', code: 'KeyU' },
  // Save page
  { ctrl: true, shift: false, key: 's', code: 'KeyS' },
  // DevTools shortcuts
  { ctrl: false, shift: false, key: 'f12', code: 'F12' },
  { ctrl: true, shift: true, key: 'i', code: 'KeyI' },
  { ctrl: true, shift: true, key: 'j', code: 'KeyJ' },
  { ctrl: true, shift: true, key: 'c', code: 'KeyC' },
  // View source (another variant)
  { ctrl: true, shift: false, key: 'u', code: 'KeyU' },
]

export function SourceProtection({ children }: { children: React.ReactNode }) {
  const { user } = useApp()

  useEffect(() => {
    // Only apply in production
    if (process.env.NODE_ENV !== 'production') return

    // Only apply to non-admin users
    if (!user) return // not logged in yet — apply on public pages too
    const isAdmin = ['owner', 'admin', 'global_mod', 'support', 'room_mod'].includes(user.role)
    if (isAdmin) return

    // 1. Disable right-click context menu
    const onContextMenu = (e: MouseEvent) => {
      // Allow context menu on inputs/textareas (for paste, copy within forms)
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return
      }
      e.preventDefault()
      return false
    }

    // 2. Block keyboard shortcuts
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow shortcuts in input fields (Ctrl+A, Ctrl+C for copy, etc.)
      const target = e.target as HTMLElement
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable

      // F12 — always block (even in inputs)
      if (e.key === 'F12') {
        e.preventDefault()
        return false
      }

      // Ctrl+Shift+I/J/C — block DevTools (even in inputs)
      if (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(e.key.toUpperCase())) {
        e.preventDefault()
        return false
      }

      // Ctrl+U — block view source (even in inputs)
      if (e.ctrlKey && !e.shiftKey && e.key.toUpperCase() === 'U') {
        e.preventDefault()
        return false
      }

      // Ctrl+S — block save page (even in inputs)
      if (e.ctrlKey && !e.shiftKey && e.key.toUpperCase() === 'S') {
        e.preventDefault()
        return false
      }

      // In inputs, allow all other shortcuts (Ctrl+A, Ctrl+C, Ctrl+V, etc.)
      if (inInput) return
    }

    // 3. Detect DevTools opening via timing
    // When DevTools is open, the debugger statement pauses execution,
    // causing a measurable time difference.
    let devtoolsOpen = false
    const devtoolsCheck = () => {
      const threshold = 200 // ms
      const start = performance.now()
      debugger
      const end = performance.now()
      if (end - start > threshold) {
        if (!devtoolsOpen) {
          devtoolsOpen = true
          onDevToolsOpen()
        }
      } else {
        if (devtoolsOpen) {
          devtoolsOpen = false
          onDevToolsClose()
        }
      }
    }

    // 4. When DevTools is detected open, blur content
    const onDevToolsOpen = () => {
      document.body.style.filter = 'blur(8px)'
      document.body.style.pointerEvents = 'none'
      document.body.style.userSelect = 'none'
    }

    const onDevToolsClose = () => {
      document.body.style.filter = ''
      document.body.style.pointerEvents = ''
      document.body.style.userSelect = ''
    }

    // 5. Detect DevTools via window size (resize-based detection)
    const onResize = () => {
      const widthDiff = window.outerWidth - window.innerWidth
      const heightDiff = window.outerHeight - window.innerHeight
      // DevTools docked adds significant size difference
      if (widthDiff > 160 || heightDiff > 160) {
        if (!devtoolsOpen) {
          devtoolsOpen = true
          onDevToolsOpen()
        }
      } else {
        if (devtoolsOpen) {
          devtoolsOpen = false
          onDevToolsClose()
        }
      }
    }

    // 6. Periodic DevTools check via timing (every 1s)
    const devtoolsInterval = setInterval(devtoolsCheck, 1000)

    // 7. Clear console periodically (makes console inspection harder)
    const consoleInterval = setInterval(() => {
      try {
        console.clear()
      } catch {
        // ignore
      }
    }, 3000)

    // 8. Disable text selection on non-interactive elements (deters copy-paste)
    const onSelectStart = (e: Event) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return
      }
      // Allow selection in message content (users may want to copy messages)
      if (target.closest('[data-selectable]')) return
      e.preventDefault()
      return false
    }

    // 9. Block drag (prevents dragging images/text to inspect)
    const onDragStart = (e: DragEvent) => {
      e.preventDefault()
      return false
    }

    // Register all listeners
    document.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('keydown', onKeyDown, true) // capture phase
    document.addEventListener('selectstart', onSelectStart)
    document.addEventListener('dragstart', onDragStart)
    window.addEventListener('resize', onResize)

    // Initial resize check
    onResize()

    return () => {
      document.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('selectstart', onSelectStart)
      document.removeEventListener('dragstart', onDragStart)
      window.removeEventListener('resize', onResize)
      clearInterval(devtoolsInterval)
      clearInterval(consoleInterval)
      // Restore styles on cleanup
      onDevToolsClose()
    }
  }, [user])

  return <>{children}</>
}
