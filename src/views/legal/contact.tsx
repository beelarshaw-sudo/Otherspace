'use client'

import { useState } from 'react'
import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from '../components/logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Mail, Shield, Flag, Crown, MessageSquare, ArrowLeft, Send, Check } from 'lucide-react'
import { toast } from 'sonner'

const SUBJECTS = [
  { id: 'general', label: 'General question' },
  { id: 'safety', label: 'Safety concern' },
  { id: 'report', label: 'Report a user or content' },
  { id: 'bug', label: 'Bug report' },
  { id: 'privacy', label: 'Privacy or data request' },
  { id: 'legal', label: 'Legal request' },
  { id: 'billing', label: 'Billing or membership' },
  { id: 'press', label: 'Press or partnership' },
]

export function ContactView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('general')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      toast.error('Please enter a message.')
      return
    }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast.error('Please enter a valid email or leave it blank.')
      return
    }
    setSending(true)
    // Simulated submission: in production this would POST to /api/contact or an email service.
    setTimeout(() => {
      setSending(false)
      setSent(true)
      toast.success('Message sent. We will reply by email if you provided one.')
    }, 800)
  }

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
            <Mail className="h-3 w-3" /> Contact
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight os-gradient-text">Get in touch.</h1>
          <p className="mt-4 text-lg text-[#919BB0] max-w-2xl mx-auto">
            Questions, safety concerns, reports, privacy requests, billing, press — pick a category and send us a message.
          </p>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-16 flex-1">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Contact form */}
          <div className="lg:col-span-2">
            <Card className="os-glass p-6 os-ring-hover">
              {sent ? (
                <div className="text-center py-10">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#35C98B]/15 border border-[#35C98B]/30 mb-4">
                    <Check className="h-7 w-7 text-[#35C98B]" />
                  </div>
                  <h2 className="text-lg font-semibold text-white">Message sent</h2>
                  <p className="text-sm text-[#919BB0] mt-2 max-w-md mx-auto">
                    Thank you. If you provided an email, we will respond within 1–3 business days. For urgent safety concerns, also use the in-app report tools.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-5 border-white/10 text-white hover:bg-white/5"
                    onClick={() => {
                      setSent(false)
                      setName('')
                      setEmail('')
                      setMessage('')
                      setSubject('general')
                    }}
                  >
                    Send another
                  </Button>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-[#919BB0]">Name (optional)</Label>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name or nickname"
                        maxLength={60}
                        className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[#919BB0]">Email (optional, for reply)</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        maxLength={120}
                        className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[#919BB0]">Subject</Label>
                    <Select value={subject} onValueChange={setSubject}>
                      <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#101522] border-white/10">
                        {SUBJECTS.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-white focus:bg-white/5">
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[#919BB0]">Message</Label>
                    <Textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us what's on your mind."
                      maxLength={2000}
                      className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478] min-h-32"
                    />
                    <p className="text-[10px] text-[#5C6478] text-right">{message.length}/2000</p>
                  </div>

                  <Button
                    type="submit"
                    disabled={sending || !message.trim()}
                    className="w-full sm:w-auto bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold"
                  >
                    {sending ? (
                      <>Sending...</>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" /> Send message
                      </>
                    )}
                  </Button>
                </form>
              )}
            </Card>
          </div>

          {/* Side cards */}
          <div className="space-y-4">
            <Card className="os-glass p-5 border-[#FF647C]/20">
              <div className="w-10 h-10 rounded-lg bg-[#FF647C]/15 border border-[#FF647C]/30 flex items-center justify-center mb-3">
                <Shield className="h-4 w-4 text-[#FF647C]" />
              </div>
              <h3 className="font-semibold text-white">Urgent safety</h3>
              <p className="text-xs text-[#919BB0] mt-2 leading-relaxed">
                If someone is in immediate danger, contact local emergency services first. Then use the in-app Report button on the offending message, user, conversation, or room — this routes to moderators immediately.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3 border-[#FF647C]/30 text-[#FF647C] hover:bg-[#FF647C]/10"
                onClick={() => navigate({ name: 'safety' })}
              >
                Read safety info
              </Button>
            </Card>

            <Card className="os-glass p-5">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-white/5 flex items-center justify-center mb-3">
                <Flag className="h-4 w-4 text-[#43D9FF]" />
              </div>
              <h3 className="font-semibold text-white">Reporting a user</h3>
              <p className="text-xs text-[#919BB0] mt-2 leading-relaxed">
                The fastest way to report a user, message, or room is to use the in-app Report option — it captures evidence and routes to moderators. Use this contact form only if you cannot access the app.
              </p>
            </Card>

            <Card className="os-glass p-5">
              <div className="w-10 h-10 rounded-lg bg-[#F4B85B]/15 border border-[#F4B85B]/30 flex items-center justify-center mb-3">
                <Crown className="h-4 w-4 text-[#F4B85B]" />
              </div>
              <h3 className="font-semibold text-white">Billing & memberships</h3>
              <p className="text-xs text-[#919BB0] mt-2 leading-relaxed">
                For subscription issues, refunds, or payment questions, select "Billing or membership" as the subject and include your nickname so we can locate your account.
              </p>
            </Card>

            <Card className="os-glass p-5">
              <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center mb-3">
                <MessageSquare className="h-4 w-4 text-[#919BB0]" />
              </div>
              <h3 className="font-semibold text-white">Response times</h3>
              <p className="text-xs text-[#919BB0] mt-2 leading-relaxed">
                We aim to respond within 1–3 business days for general inquiries. Legal and safety requests are prioritized and typically answered within 24 hours.
              </p>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}
