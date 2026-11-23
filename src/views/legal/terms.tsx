'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  FileText, Shield, Crown, Ban, AlertTriangle, Globe, Scale, CreditCard, ArrowLeft,
} from 'lucide-react'

const SECTIONS = [
  {
    icon: FileText,
    title: 'Acceptance of terms',
    body: 'By entering OTHERSPACE — whether as a guest or a registered user — you agree to these Terms of Service and to our Community Guidelines and Privacy Policy. If you do not agree, do not use the platform. These terms form a binding agreement between you and OTHERSPACE.',
  },
  {
    icon: Shield,
    title: 'Eligibility',
    body: 'You must be at least 18 years old to use OTHERSPACE. By entering, you confirm that you are 18 or older. We do not knowingly allow minors. Some features (such as paid memberships) may have additional eligibility requirements imposed by our payment provider (e.g. a valid payment method in a supported region).',
  },
  {
    icon: Globe,
    title: 'Your account',
    body: 'You are responsible for all activity that occurs under your nickname. Keep your session secure. Do not share, transfer, or sell your account. You may have multiple nicknames (e.g. one as a guest and one as a registered user), but circumventing bans or suspensions by creating new accounts is prohibited and may result in immediate bans on all accounts.',
  },
  {
    icon: AlertTriangle,
    title: 'Acceptable use',
    body: 'You agree not to: post illegal, harmful, threatening, abusive, harassing, defamatory, or hateful content; share content that sexualizes minors; doxx or otherwise share private information without consent; impersonate staff or another user; spam, scam, or phish; attempt to disrupt the service (DDoS, scraping at scale, automated abuse); circumvent rate limits or moderation; or use OTHERSPACE for any unlawful purpose. Violations may result in content removal, account suspension, or permanent ban.',
  },
  {
    icon: Ban,
    title: 'Enforcement and termination',
    body: 'We may suspend, restrict, or terminate your access at any time, with or without notice, for violations of these terms or to protect the platform and its users. Critical violations (threats, exploitation of minors, illegal content) result in immediate permanent bans and may be reported to authorities. You may close your account at any time from Settings → Data.',
  },
  {
    icon: Crown,
    title: 'Paid memberships',
    body: 'OTHERSPACE offers optional paid memberships (PLUS and SUPPORTER). Pricing is displayed on the pricing page and may change with notice. Subscriptions renew automatically on a monthly cycle until canceled. You can cancel anytime from your account settings; cancellation stops future renewals but does not refund the current period. Refunds for accidental or duplicate charges may be requested via our contact page within 14 days of the charge.',
  },
  {
    icon: CreditCard,
    title: 'Payment processing',
    body: 'Payments are processed by our third-party payment provider. OTHERSPACE does not store your full card number or banking details. The provider\'s terms of service apply to your use of their service. By upgrading, you authorize us to charge the displayed amount via the provider for the current and subsequent billing cycles until cancellation.',
  },
  {
    icon: Scale,
    title: 'Intellectual property',
    body: 'OTHERSPACE, the OTHERSPACE name, the logo, and the design of the platform are owned by us. You retain ownership of the content you post (messages, profile text, avatar). By posting, you grant us a worldwide, non-exclusive, royalty-free license to host, store, display, and process that content for the purpose of operating the platform. You may delete your content at any time by deleting the message, conversation, or account.',
  },
  {
    icon: Shield,
    title: 'Disclaimers',
    body: 'OTHERSPACE is provided "as is" and "as available" without warranties of any kind, express or implied. We do not warrant that the service will be uninterrupted, secure, or error-free. We do not guarantee the accuracy of user-posted content. You use OTHERSPACE at your own risk.',
  },
  {
    icon: AlertTriangle,
    title: 'Limitation of liability',
    body: 'To the maximum extent permitted by law, OTHERSPACE and its operators shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, profits, or goodwill, arising from your use of or inability to use the service. Our total liability for any claim arising from these terms is limited to the amount you have paid us in the past 12 months, or USD $50, whichever is greater.',
  },
  {
    icon: Globe,
    title: 'Governing law and disputes',
    body: 'These terms are governed by the laws of the jurisdiction where OTHERSPACE is operated, without regard to conflict-of-law principles. You and OTHERSPACE agree to attempt to resolve any dispute informally first. If we cannot resolve it within 30 days, the dispute shall be resolved by binding arbitration, except that you may bring small-claims court actions in your local jurisdiction. Class actions are not permitted.',
  },
  {
    icon: FileText,
    title: 'Changes to these terms',
    body: 'We may update these terms from time to time. Material changes will be announced in-app and via the platform. Continued use after changes take effect constitutes acceptance of the updated terms. If you do not agree to updated terms, you should stop using the platform and request account deletion.',
  },
]

export function TermsView() {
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 text-xs text-[#8B7CFF] mb-5">
            <FileText className="h-3 w-3" /> Terms of Service
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">The rules of the road.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            These Terms govern your use of OTHERSPACE. They are written in plain language wherever possible. We want you to actually read them.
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
                    <h2 className="text-base font-semibold text-white">
                      <span className="text-[#5C6478] mr-2">{i + 1}.</span>
                      {s.title}
                    </h2>
                    <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">{s.body}</p>
                  </div>
                </div>
              </Card>
            )
          })}

          <Card className="os-glass p-5">
            <h2 className="text-base font-semibold text-white">Contact</h2>
            <p className="text-sm text-[#919BB0] mt-2 leading-relaxed">
              Questions about these terms? Reach us via the <button onClick={() => navigate({ name: 'contact' })} className="text-[#43D9FF] hover:underline">contact page</button>. Legal notices should be marked "Legal" in the subject.
            </p>
          </Card>
        </div>
      </section>
    </div>
  )
}
