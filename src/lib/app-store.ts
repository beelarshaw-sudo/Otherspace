/**
 * OTHERSPACE - Client-side app state: current user, locale, theme, socket.
 */
import { create } from 'zustand'
import type { Locale } from './i18n'
import { isRTL } from './i18n'

export interface CurrentUser {
  id: string
  nickname: string
  accountType: 'guest' | 'registered'
  role: 'user' | 'owner' | 'admin' | 'global_mod' | 'room_mod' | 'support'
  status: string
  membershipTier: 'free' | 'plus' | 'supporter'
  bio: string | null
  avatarUrl: string | null
  avatarFrame: string | null
  profileTheme: string | null
  country: string | null
  languages: string[]
  interests: string[]
  profileVisibility: string
  dmPermission: string
  showOnline: boolean
  showLastSeen: boolean
  readReceipts: boolean
  interfaceDensity: 'comfortable' | 'compact'
  reducedMotion: boolean
  locale: Locale
  ageConfirmed: boolean
  createdAt: string
}

interface AppState {
  user: CurrentUser | null
  loadingUser: boolean
  locale: Locale
  setUser: (user: CurrentUser | null) => void
  setLoadingUser: (b: boolean) => void
  setLocale: (l: Locale) => void
  updateUser: (patch: Partial<CurrentUser>) => void
}

function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  const stored = localStorage.getItem('os_locale') as Locale | null
  if (stored) return stored
  const nav = navigator.language.slice(0, 2).toLowerCase()
  const supported: Locale[] = ['en','es','ar','ur','fr','de','pt','tr','zh','ja']
  return (supported.includes(nav as Locale) ? nav : 'en') as Locale
}

export const useApp = create<AppState>((set) => ({
  user: null,
  loadingUser: true,
  locale: detectInitialLocale(),
  setUser: (user) => {
    if (typeof window !== 'undefined') {
      if (user) {
        localStorage.setItem('os_locale', user.locale)
        document.documentElement.lang = user.locale
        document.documentElement.dir = isRTL(user.locale) ? 'rtl' : 'ltr'
      }
    }
    set({ user, locale: user?.locale ?? detectInitialLocale() })
  },
  setLoadingUser: (b) => set({ loadingUser: b }),
  setLocale: (l) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('os_locale', l)
      document.documentElement.lang = l
      document.documentElement.dir = isRTL(l) ? 'rtl' : 'ltr'
    }
    set({ locale: l })
  },
  updateUser: (patch) =>
    set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
}))

/** Fetch the current user from /api/auth/me */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return data.user ?? null
  } catch {
    return null
  }
}
