'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Shield, Users, MessageSquare, AlertTriangle, Ban, Heart, Globe, Lock, ArrowLeft,
} from 'lucide-react'

const SECTIONS = [
  {
    icon: Shield,
    title: 'Be human. Be kind.',
    body: 'OTHERSPACE exists so strangers from anywhere can talk to each other. Treat every person you meet here with the same respect you would expect in return. Disagreements are fine — harassment, targeted abuse, and pile-ons are not.',
  },
  {
    icon: Globe,
    title: 'A global, multilingual space',
    body: 'You will encounter people from different countries, cultures, religions, and lived experiences. Something that seems obvious to you may not be obvious to someone on the other side of the world. Lead with curiosity, not contempt.',
  },
  {
    icon: Users,
    title: 'Age requirement',
    body: 'OTHERSPACE is intended for users 18 years of age or older. By entering, you confirm that you are at least 18. We do not knowingly allow minors on the platform. If you discover a user who is underage, please report them immediately so we can remove their account.',
  },
  {
    icon: MessageSquare,
    title: 'Consent in private messages',
    body: 'A message request is not an invitation to send sexual content, threats, or pressure. If someone declines your request, accept the answer. Repeated unwanted contact after a decline is harassment and will result in suspension or ban.',
  },
  {
    icon: AlertTriangle,
    title: 'What is not allowed',
    body: 'Sexual content involving minors, threats of violence, encouragement of self-harm or suicide, doxxing, non-consensual sexual content, hate speech targeting protected groups, promotion of terrorism, illegal goods or services, impersonation of staff, and spam. This list is illustrative, not exhaustive.',
  },
  {
    icon: Ban,
    title: 'Enforcement',
    body: 'We use a graduated enforcement model. Most first violations result in a warning or temporary suspension. Repeat or severe violations lead to permanent bans. Critical violations (threats, CSAM, terrorism) lead to immediate permanent bans and may be reported to the relevant authorities.',
  },
  {
    icon: Heart,
    title: 'Help us keep OTHERSPACE safe',
    body: 'Use the Report button on any message, conversation, room, or profile to flag content that violates these guidelines. Every report is reviewed by a moderator. False or retaliatory reports may result in enforcement against the reporter.',
  },
  {
    icon: Lock,
    title: 'Privacy and pseudonymity',
    body: 'You do not need to share your real name, location, or contact information. In fact, we encourage you not to. Do not pressure other users for personal information, and never share someone else\'s private information without consent (doxxing).',
  },
]

export function GuidelinesView() {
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

      {/* Hero */}
      <section className="px-4 sm:px-6 lg:px-8 pt-16 pb-10 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 text-xs text-[#8B7CFF] mb-5">
            <Shield className="h-3 w-3" /> Community Guidelines
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">Be human. Be kind.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            OTHERSPACE is a global, anonymous space for conversation. These guidelines exist to keep it that way — open, real, and safe.
          </p>
        </div>
      </section>

      {/* Content */}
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
            <h2 className="text-base font-semibold text-[#F4B85B]">Reporting & escalation</h2>
            <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">
              You can report a message, user, conversation, or room from the in-app menu. Reports are routed to the moderation team and prioritized by severity. Critical reports (threats, exploitation) are escalated immediately. For urgent safety concerns that require law enforcement intervention, contact local emergency services first, then notify us at <button onClick={() => navigate({ name: 'contact' })} className="text-[#43D9FF] hover:underline">our contact page</button>.
            </p>
          </Card>

          <Card className="os-glass p-5 border-white/5">
            <h2 className="text-base font-semibold text-white">Changes to these guidelines</h2>
            <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">
              We may update these guidelines as OTHERSPACE grows. Material changes will be announced in-app. Continued use after changes take effect constitutes acceptance of the updated guidelines. The current version always lives here.
            </p>
          </Card>
        </div>
      </section>
    </div>
  )
}
