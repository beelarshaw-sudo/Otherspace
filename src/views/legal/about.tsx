'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Globe, MessageSquare, Users, Shield, Heart, Crown, Sparkles, Zap, Lock, Code, ArrowLeft,
} from 'lucide-react'

const VALUES = [
  {
    icon: Globe,
    title: 'Global by default',
    body: 'OTHERSPACE is built for people who want to talk to someone they would never otherwise meet. Every default in the product points toward the wider world, not your existing social graph.',
  },
  {
    icon: Lock,
    title: 'Pseudonymous by design',
    body: 'You don\'t have to be yourself here. Pick a nickname, be anyone. We don\'t ask for email or phone number to start. Premium members can reserve a nickname permanently, but no identity is ever verified against a real-world name.',
  },
  {
    icon: Heart,
    title: 'Free forever',
    body: 'Core chat, messaging, friends, profiles, blocking, reporting — all free, always. Premium memberships fund the platform and unlock cosmetic perks; they never gate essential functionality.',
  },
  {
    icon: Shield,
    title: 'Safety as infrastructure',
    body: 'Blocking, muting, reporting, rate limits, moderation tooling, audit logs — safety isn\'t a feature bolted on at the end, it\'s part of the foundation. We invest in tools for both users and moderators.',
  },
]

const STATS = [
  { icon: Globe, label: 'Languages supported', value: '10' },
  { icon: MessageSquare, label: 'Real-time protocol', value: 'Socket.IO' },
  { icon: Users, label: 'Curated rooms', value: '10+' },
  { icon: Sparkles, label: 'Design philosophy', value: 'Dark, premium, minimal' },
]

const TECH_STACK = [
  'Next.js 16 — React 19, server components, app router',
  'TypeScript — end-to-end type safety',
  'Tailwind CSS v4 — utility-first design system',
  'Prisma ORM — typed database access',
  'Socket.IO — real-time chat gateway',
  'shadcn/ui — accessible component primitives',
  'Bun — package manager and runtime',
  'Caddy — reverse proxy with TLS',
]

export function AboutView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 os-glass-strong border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate({ name: 'landing' })} className="flex items-center gap-2 text-sm text-[#919BB0] hover:text-white transition">
            <ArrowLeft className="h-4 w-4 os-flip" />
            Back
          </button>
          <Logo size={22} />
          <Button
            size="sm"
            className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90"
            onClick={() => navigate({ name: 'enter' })}
          >
            {t('hero.cta.enter')}
          </Button>
        </div>
      </header>

      <section className="px-4 sm:px-6 lg:px-8 pt-16 pb-10 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#8B7CFF]/15 to-[#43D9FF]/15 border border-white/10 text-xs text-[#43D9FF] mb-5">
            <Sparkles className="h-3 w-3" /> About OTHERSPACE
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">The world is closer than you think.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            OTHERSPACE is a global, pseudonymous chat platform for strangers to meet, talk, and discover perspectives they wouldn't otherwise encounter.
          </p>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-3xl mx-auto">
          <Card className="os-glass p-6 os-ring-hover">
            <h2 className="text-xl font-semibold text-white">Our story</h2>
            <div className="mt-4 space-y-3 text-sm text-[#919BB0] leading-relaxed">
              <p>
                OTHERSPACE started as a simple question: what if talking to a stranger on the other side of the world could feel as natural as sending a text? Social platforms had become about curating audiences and optimizing engagement. We wanted to build something quieter and stranger — a place where you could show up, pick a name, and just talk.
              </p>
              <p>
                We chose anonymity on purpose. Real names make the internet smaller: you only talk to people you already know, and you only say things that won\'t get you in trouble at work. Pseudonyms let you explore. They also lower the stakes — you can be wrong, change your mind, and start over.
              </p>
              <p>
                But anonymity cuts both ways. So we built safety into the foundation: blocking, reporting, muting, rate limits, moderation infrastructure, audit logs, and a graduated enforcement model. We are 18+ by default and treat exploitation of minors as a critical violation with immediate bans and law enforcement reporting.
              </p>
              <p>
                We are user-supported, not ad-supported. Premium memberships (PLUS and SUPPORTER) fund development and unlock cosmetic perks — reserved nicknames, themes, frames — without ever locking essential functionality behind a paywall. Free users get the full experience.
              </p>
            </div>
          </Card>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-white text-center mb-8">What we believe</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {VALUES.map((v) => {
              const Icon = v.icon
              return (
                <Card key={v.title} className="os-glass p-5 os-ring-hover">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-white/5 flex items-center justify-center mb-3">
                    <Icon className="h-4 w-4 text-[#43D9FF]" />
                  </div>
                  <h3 className="font-semibold text-white">{v.title}</h3>
                  <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">{v.body}</p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-white text-center mb-8">By the numbers</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STATS.map((s) => {
              const Icon = s.icon
              return (
                <Card key={s.label} className="os-glass p-4 text-center">
                  <Icon className="h-5 w-5 mx-auto text-[#43D9FF] mb-2" />
                  <div className="text-xl font-bold text-white">{s.value}</div>
                  <div className="text-[11px] text-[#919BB0] mt-0.5">{s.label}</div>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-3xl mx-auto">
          <Card className="os-glass p-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Code className="h-4 w-4 text-[#43D9FF]" /> Built with
            </h2>
            <ul className="mt-3 space-y-1.5">
              {TECH_STACK.map((line) => (
                <li key={line} className="text-sm text-[#919BB0] flex items-start gap-2">
                  <span className="text-[#43D9FF] mt-0.5">·</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-16 border-t border-white/5 pt-12">
        <div className="max-w-3xl mx-auto text-center">
          <Zap className="h-8 w-8 mx-auto text-[#F4B85B] mb-3" />
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Step in.</h2>
          <p className="text-[#919BB0] mt-2">Pick a nickname. Say hello to someone new.</p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold px-8 h-12"
              onClick={() => navigate({ name: 'enter' })}
            >
              {t('hero.cta.enter')}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white/10 text-white hover:bg-white/5 h-12"
              onClick={() => navigate({ name: 'pricing' })}
            >
              <Crown className="h-4 w-4 text-[#F4B85B]" /> See plans
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
