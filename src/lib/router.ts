/**
 * OTHERSPACE - Client-side SPA router store
 *
 * The sandbox only exposes the `/` route externally, so OTHERSPACE uses a
 * client-side router that simulates URLs via window.location.hash and renders
 * the appropriate view inside the single root page. This keeps deep-linking
 * and back/forward button support.
 */
import { create } from 'zustand'

export type Route =
  | { name: 'landing' }
  | { name: 'enter' }
  | { name: 'explore' }
  | { name: 'rooms' }
  | { name: 'chat'; roomId?: string }
  | { name: 'messages'; conversationId?: string }
  | { name: 'friends' }
  | { name: 'notifications' }
  | { name: 'profile'; nickname?: string }
  | { name: 'settings' }
  | { name: 'membership' }
  | { name: 'pricing' }
  | { name: 'guidelines' }
  | { name: 'safety' }
  | { name: 'privacy' }
  | { name: 'terms' }
  | { name: 'about' }
  | { name: 'contact' }
  | { name: 'admin'; tab?: string }

interface RouterState {
  route: Route
  params: Record<string, string>
  navigate: (route: Route) => void
  back: () => void
}

function parseHash(): Route {
  if (typeof window === 'undefined') return { name: 'landing' }
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (!hash) return { name: 'landing' }
  const [path, query] = hash.split('?')
  const segments = path.split('/').filter(Boolean)
  if (segments.length === 0) return { name: 'landing' }
  const [first, second] = segments
  switch (first) {
    case 'enter': return { name: 'enter' }
    case 'explore': return { name: 'explore' }
    case 'rooms': return { name: 'rooms' }
    case 'chat': return { name: 'chat', roomId: second }
    case 'messages': return { name: 'messages', conversationId: second }
    case 'friends': return { name: 'friends' }
    case 'notifications': return { name: 'notifications' }
    case 'profile': return { name: 'profile', nickname: second ? decodeURIComponent(second) : undefined }
    case 'settings': return { name: 'settings' }
    case 'membership': return { name: 'membership' }
    case 'pricing': return { name: 'pricing' }
    case 'guidelines': return { name: 'guidelines' }
    case 'safety': return { name: 'safety' }
    case 'privacy': return { name: 'privacy' }
    case 'terms': return { name: 'terms' }
    case 'about': return { name: 'about' }
    case 'contact': return { name: 'contact' }
    case 'admin': return { name: 'admin', tab: second }
    default: return { name: 'landing' }
  }
}

function routeToHash(route: Route): string {
  switch (route.name) {
    case 'landing': return '#/'
    case 'enter': return '#/enter'
    case 'explore': return '#/explore'
    case 'rooms': return '#/rooms'
    case 'chat': return route.roomId ? `#/chat/${route.roomId}` : '#/chat'
    case 'messages': return route.conversationId ? `#/messages/${route.conversationId}` : '#/messages'
    case 'friends': return '#/friends'
    case 'notifications': return '#/notifications'
    case 'profile': return route.nickname ? `#/profile/${encodeURIComponent(route.nickname)}` : '#/profile'
    case 'settings': return '#/settings'
    case 'membership': return '#/membership'
    case 'pricing': return '#/pricing'
    case 'guidelines': return '#/guidelines'
    case 'safety': return '#/safety'
    case 'privacy': return '#/privacy'
    case 'terms': return '#/terms'
    case 'about': return '#/about'
    case 'contact': return '#/contact'
    case 'admin': return route.tab ? `#/admin/${route.tab}` : '#/admin'
  }
}

export const useRouter = create<RouterState>((set) => ({
  route: typeof window !== 'undefined' ? parseHash() : { name: 'landing' },
  params: {},
  navigate: (route) => {
    if (typeof window !== 'undefined') {
      window.location.hash = routeToHash(route)
    }
    set({ route })
  },
  back: () => {
    if (typeof window !== 'undefined') {
      window.history.back()
    }
  },
}))

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    useRouter.setState({ route: parseHash() })
  })
}

/** Helper hook for components */
export function useNavigate() {
  return useRouter((s) => s.navigate)
}
