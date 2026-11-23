'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Shield, AlertTriangle, Ban, Flag, Lock, Heart, MessageSquare, Users, Phone, ArrowLeft,
} from 'lucide-react'

const SECTIONS = [
  {
    icon: Shield,
    title: 'Our approach to safety',
    body: 'OTHERSPACE is designed to be a safer place for strangers to meet and talk. We combine infrastructure (blocking, muting, reporting, moderation tooling, rate limits) with human moderation (a trained team that reviews reports and acts on violations). No platform can guarantee perfect safety, but we are committed to continuously improving.',
  },
  {
    icon: Lock,
    title: 'Pseudonymous by default',
    body: 'You do not need to share your real name, location, or contact information. We strongly encourage you to keep personal information private. Never feel pressured to share your full name, address, phone number, school, workplace, or financial details with someone you met here.',
  },
  {
    icon: Flag,
    title: 'Reporting tools',
    body: 'Every message, profile, conversation, and room has a Report option. Choose a reason (harassment, threat, hate, sexual, scam, spam, illegal, other) and add an optional description. Reports are reviewed by moderators, with critical reports (threats, exploitation, illegal content) escalated immediately.',
  },
  {
    icon: Ban,
    title: 'Blocking and muting',
    body: 'If another user is bothering you, you can block them from their profile or from a direct message. Blocked users cannot send you messages or view your profile. You can also mute a conversation to silence notifications without leaving it. Both actions are reversible from your settings.',
  },
  {
    icon: AlertTriangle,
    title: 'What to do in an emergency',
    body: 'If you believe someone is in immediate danger, contact local emergency services first. OTHERSPACE is not a crisis service. We cooperate with law enforcement on credible threats of violence, exploitation of minors, and other illegal activity, and we may share account information when legally required or when lives are at risk.',
  },
  {
    icon: Heart,
    title: 'If you encounter self-harm or suicidal content',
    body: 'Take it seriously. Encourage the person to contact a local crisis line. Many countries have free, confidential hotlines (for example, the 988 Suicide and Crisis Lifeline in the United States). Use the report button and select "threat" or "other" so our moderators can review. Do not promise secrecy — a life comes before privacy.',
  },
  {
    icon: MessageSquare,
    title: 'Avoiding scams',
    body: 'Be skeptical of anyone who asks for money, cryptocurrency, gift cards, "verification" fees, or remote access to your devices — no matter how friendly or urgent they seem. Romance scams, investment scams, and impersonation of staff are the most common. OTHERSPACE staff will never message you asking for payment or your password.',
  },
  {
    icon: Users,
    title: 'Protecting minors',
    body: 'OTHERSPACE is 18+. If you learn that another user is underage, report them immediately so we can remove their account. If anyone shares content that sexualizes a minor, report it as "sexual" — this is treated as a critical report, results in immediate permanent ban, and is reported to the relevant authorities.',
  },
]

export function SafetyView() {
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF647C]/15 border border-[#FF647C]/30 text-xs text-[#FF647C] mb-5">
            <Shield className="h-3 w-3" /> Safety information
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">Talk to strangers, safely.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            OTHERSPACE gives you tools to stay in control. Here is how to use them — and what to do when something goes wrong.
          </p>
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

          <Card className="os-glass p-5 border-[#F4B85B]/20">
            <h2 className="text-base font-semibold text-[#F4B85B] flex items-center gap-2">
              <Phone className="h-4 w-4" /> Crisis resources
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#919BB0]">
              <li><span className="text-white">United States:</span> 988 (Suicide and Crisis Lifeline) · Text 988</li>
              <li><span className="text-white">United Kingdom:</span> 116 123 (Samaritans)</li>
              <li><span className="text-white">International:</span> findahelpline.com lists free, confidential hotlines in over 130 countries.</li>
              <li><span className="text-white">Children & teens (worldwide):</span> childhelplineinternational.org — though OTHERSPACE is 18+, we list this for anyone in crisis.</li>
            </ul>
            <p className="text-xs text-[#5C6478] mt-3">
              If you are in immediate danger, contact local emergency services first.
            </p>
          </Card>

          <Card className="os-glass p-5">
            <h2 className="text-base font-semibold text-white">Contacting safety & moderation</h2>
            <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">
              For non-urgent safety concerns that don't fit the in-app report flow, reach us via our <button onClick={() => navigate({ name: 'contact' })} className="text-[#43D9FF] hover:underline">contact page</button>. For urgent legal or law-enforcement requests, please use the contact page with subject "Legal request" — staff will respond promptly.
            </p>
          </Card>
        </div>
      </section>
    </div>
  )
}
