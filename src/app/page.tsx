'use client'

import { useEffect } from 'react'
import { useRouter } from '@/lib/router'
import { useApp, fetchCurrentUser } from '@/lib/app-store'
import { LandingView } from '@/views/landing'
import { EnterView } from '@/views/enter'
import { ChatApp } from '@/views/chat-app'
import { MessagesView } from '@/views/messages'
import { FriendsView } from '@/views/friends'
import { NotificationsView } from '@/views/notifications'
import { ProfileView } from '@/views/profile'
import { SettingsView } from '@/views/settings'
import { MembershipView } from '@/views/membership'
import { PricingView } from '@/views/pricing'
import { GuidelinesView } from '@/views/legal/guidelines'
import { SafetyView } from '@/views/legal/safety'
import { PrivacyView } from '@/views/legal/privacy'
import { TermsView } from '@/views/legal/terms'
import { AboutView } from '@/views/legal/about'
import { ContactView } from '@/views/legal/contact'
import { ExploreView } from '@/views/explore'
import { RoomsView } from '@/views/rooms'
import { AdminView } from '@/views/admin'
import { LandingFooter } from '@/views/components/landing-footer'
import { isRTL } from '@/lib/i18n'

export default function Home() {
  const { route } = useRouter()
  const { user, loadingUser, setUser, setLoadingUser, locale } = useApp()

  // Fetch current user on mount
  useEffect(() => {
    let active = true
    ;(async () => {
      setLoadingUser(true)
      const u = await fetchCurrentUser()
      if (active) {
        setUser(u)
        setLoadingUser(false)
      }
    })()
    return () => { active = false }
  }, [setUser, setLoadingUser])

  // Sync RTL + lang
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = isRTL(locale) ? 'rtl' : 'ltr'
  }, [locale])

  // Public views (no auth needed)
  if (route.name === 'landing') {
    return (
      <>
        <LandingView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'enter') {
    return (
      <>
        <EnterView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'pricing') {
    return (
      <>
        <PricingView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'guidelines') {
    return (
      <>
        <GuidelinesView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'safety') {
    return (
      <>
        <SafetyView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'privacy') {
    return (
      <>
        <PrivacyView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'terms') {
    return (
      <>
        <TermsView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'about') {
    return (
      <>
        <AboutView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'contact') {
    return (
      <>
        <ContactView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'explore') {
    return (
      <>
        <ExploreView />
        <LandingFooter />
      </>
    )
  }
  if (route.name === 'rooms') {
    return (
      <>
        <RoomsView />
        <LandingFooter />
      </>
    )
  }

  // Loading state for protected views
  if (loadingUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="os-shimmer w-32 h-1 rounded-full" />
      </div>
    )
  }

  // Protected views
  if (!user) {
    // Not authenticated — show enter view
    return (
      <>
        <EnterView />
        <LandingFooter />
      </>
    )
  }

  switch (route.name) {
    case 'chat': return <ChatApp roomId={route.roomId} />
    case 'messages': return <MessagesView conversationId={route.conversationId} />
    case 'friends': return <FriendsView />
    case 'notifications': return <NotificationsView />
    case 'profile': return <ProfileView nickname={route.nickname} />
    case 'settings': return <SettingsView />
    case 'membership': return <MembershipView />
    case 'admin': return <AdminView tab={route.tab} />
    default:
      return <ChatApp />
  }
}
