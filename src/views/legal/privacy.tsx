'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Lock, Database, Eye, Globe, Trash2, Shield, Cookie, Mail, ArrowLeft, MessageSquare, Users,
} from 'lucide-react'

const SECTIONS = [
  {
    icon: Eye,
    title: 'What information we collect',
    body: 'OTHERSPACE is intentionally minimalist about data. When you enter, we store your chosen nickname, account type (guest or registered), age confirmation, and a session token in an HTTP-only cookie. When you chat, we store your messages, the rooms and conversations you participate in, friend relationships, blocks, reports, and notifications. If you upgrade to a paid membership, we store your subscription status and payment records (we never see your full card number — that stays with our payment provider).',
  },
  {
    icon: Lock,
    title: 'How we use your information',
    body: 'We use your data to operate the platform: deliver messages in real time, show your profile to people you allow, sync your conversations across devices, and enforce our guidelines. We use aggregated, de-identified analytics to understand broad usage patterns (e.g. how many people are online, how many messages were sent today). We do not sell your data. We do not show you ads.',
  },
  {
    icon: Cookie,
    title: 'Cookies and session storage',
    body: 'OTHERSPACE uses a single essential cookie, os_session, which contains your session token. This cookie is HTTP-only (not readable by JavaScript) and Secure (transmitted only over HTTPS). We do not use third-party tracking cookies, advertising cookies, or fingerprinting. If you clear your cookies, you will be logged out.',
  },
  {
    icon: Globe,
    title: 'Where your data is stored',
    body: 'Message data, profile data, and conversation metadata are stored in our primary database. Real-time presence (who is online, who is typing) is stored in memory on our chat gateway and is not persisted beyond a few minutes. Backups of the primary database may be retained for disaster recovery. Your data is processed in the region where our servers are hosted; if you are in a jurisdiction with strict data transfer rules (e.g. the EU under GDPR), you acknowledge that your data may be transferred to and processed in another region.',
  },
  {
    icon: Users,
    title: 'What others can see about you',
    body: 'By default, your profile (nickname, avatar, bio, joined date, languages, interests) is visible to anyone. You can change this in Privacy settings to friends-only or private. Your online status and last seen timestamp are visible to others only if you opt in. Read receipts are sent only if you opt in. Direct messages are visible only to you and your conversation partner — never to other users.',
  },
  {
    icon: Shield,
    title: 'When we share your data',
    body: 'We share account information with law enforcement only when legally compelled (subpoena, court order) or when we believe someone is in imminent danger, when content involving exploitation of minors is detected, or in response to credible threats of violence. We share limited data with our payment processor when you purchase a membership (email and billing details as needed). We do not share data for advertising purposes with anyone.',
  },
  {
    icon: Database,
    title: 'How long we keep your data',
    body: 'We keep your data for as long as your account is active. Messages are subject to the platform message-retention setting (visible to admins); older messages may be purged on a schedule. Reports and moderation actions are retained for up to 24 months for safety and audit purposes. Payment records are retained for the period required by tax and financial regulations in our jurisdiction (typically 5–7 years).',
  },
  {
    icon: Trash2,
    title: 'Your rights',
    body: 'You have the right to access, correct, export, or delete the personal data we hold about you. You can update most profile fields directly in Settings. You can request a data export or account deletion from Settings → Data. Deletion requests are processed within 30 days. Some data (anonymized aggregates, records required by law) may be retained after deletion. If you are in the EU, UK, or California, additional rights under GDPR or CCPA/CPRA apply; contact us to exercise them.',
  },
  {
    icon: Mail,
    title: 'Data breach notification',
    body: 'In the event of a confirmed data breach that poses a risk to your rights or freedoms, we will notify affected users and the relevant supervisory authority without undue delay, and in any case within 72 hours of becoming aware of the breach, as required by applicable law.',
  },
  {
    icon: MessageSquare,
    title: 'Children\'s privacy',
    body: 'OTHERSPACE is not directed at children under 18 and we do not knowingly collect information from children. If we become aware that a user is under 18, we will delete their account. If you believe a minor has an account, please report it via the in-app tools or our contact page.',
  },
]

export function PrivacyView() {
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#43D9FF]/15 border border-[#43D9FF]/30 text-xs text-[#43D9FF] mb-5">
            <Lock className="h-3 w-3" /> Privacy Policy
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">Your data, your call.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            OTHERSPACE collects the minimum needed to keep the platform running — and gives you control over the rest.
          </p>
          <p className="mt-3 text-xs text-[#5C6478]">Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-16 flex-1">
        <div className="max-w-3xl mx-auto space-y-4">
          {SECTIONS.map((s, i) => {
            const Icon = s.icon
            return (
              <Card key={i} className="os-glass p-5 os-ring-hover">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-white/5 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 text-[#43D9FF]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-white">{s.title}</h2>
                    <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">{s.body}</p>
                  </div>
                </div>
              </Card>
            )
          })}

          <Card className="os-glass p-5">
            <h2 className="text-base font-semibold text-white">Contact us about privacy</h2>
            <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">
              Questions, requests, or complaints about your personal data? Reach our team via the <button onClick={() => navigate({ name: 'contact' })} className="text-[#43D9FF] hover:underline">contact page</button>. We respond to verified privacy requests within 30 days. If you are in the EU, you can also lodge a complaint with your local data protection authority.
            </p>
          </Card>
        </div>
      </section>
    </div>
  )
}
