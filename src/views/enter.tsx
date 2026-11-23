'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card } from '@/components/ui/card'
import { Logo } from './components/logo'
import { LanguagePicker } from './components/language-picker'
import { Check, X, Loader2, Shuffle, ArrowLeft, Sparkles } from 'lucide-react'
import { toast } from 'sonner'

type CheckState = 'idle' | 'checking' | 'available' | 'taken' | 'invalid'

export function EnterView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { setUser, locale, setLocale } = useApp()
  const [nickname, setNickname] = useState('')
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const [checkState, setCheckState] = useState<CheckState>('idle')
  const [checkReason, setCheckReason] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [loginNick, setLoginNick] = useState('')
  const [loginPass, setLoginPass] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // If already logged in, redirect to chat
  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setUser(d.user)
          navigate({ name: 'chat' })
        }
      })
      .catch(() => {})
  }, [navigate, setUser])

  const runCheck = useCallback((value: string) => {
    if (!value || value.length < 3) {
      setCheckState('idle')
      setCheckReason('')
      return
    }
    setCheckState('checking')
    fetch(`/api/nickname/check?nick=${encodeURIComponent(value)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.available) {
          setCheckState('available')
          setCheckReason('')
        } else {
          setCheckState(d.reason === 'Already taken' ? 'taken' : 'invalid')
          setCheckReason(d.reason ?? '')
        }
      })
      .catch(() => setCheckState('idle'))
  }, [])

  const onChange = (value: string) => {
    // Sanitize: only allow letters/numbers/._-
    const cleaned = value.replace(/[^\p{L}\p{N}._-]/gu, '').slice(0, 20)
    setNickname(cleaned)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setCheckState('idle')
    if (cleaned.length >= 3) {
      debounceRef.current = setTimeout(() => runCheck(cleaned), 350)
    }
  }

  const generateRandom = () => {
    fetch('/api/auth/enter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ random: true, ageConfirmed: true }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          toast.error(d.error)
          return
        }
        if (d.user) {
          setUser(d.user)
          navigate({ name: 'chat' })
        }
      })
      .catch(() => toast.error('Network error'))
  }

  const doLogin = async () => {
    setLoginLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: loginNick, password: loginPass }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      if (data.user) {
        setUser(data.user)
        navigate({ name: data.redirectTo?.replace('#/', '') === 'admin' ? 'admin' : 'chat' })
      }
    } catch {
      toast.error('Network error')
    } finally {
      setLoginLoading(false)
    }
  }

  const submit = async () => {
    if (!ageConfirmed) {
      toast.error(t('enter.ageConfirm'))
      return
    }
    if (nickname.length < 3) {
      toast.error('Pick a nickname first.')
      return
    }
    if (checkState !== 'available') {
      toast.error('Nickname not available.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/auth/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, ageConfirmed }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      if (data.user) {
        setUser(data.user)
        navigate({ name: 'chat' })
      }
    } catch {
      toast.error('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar */}
      <header className="border-b border-white/5 os-glass-strong">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={() => navigate({ name: 'landing' })} className="flex items-center gap-2 text-sm text-[#919BB0] hover:text-white transition">
            <ArrowLeft className="h-4 w-4 os-flip" />
            Back
          </button>
          <Logo />
          <LanguagePicker locale={locale} onChange={setLocale} />
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#8B7CFF]/20 to-[#43D9FF]/20 border border-white/5 mb-6">
              <Sparkles className="h-8 w-8 text-[#43D9FF]" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white">{t('enter.title')}</h1>
            <p className="text-[#919BB0] mt-2">{t('enter.subtitle')}</p>
          </div>

          <Card className="os-glass p-6 os-ring-hover">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="nick" className="text-[#919BB0] text-sm">
                  Nickname
                </Label>
                <div className="relative">
                  <Input
                    id="nick"
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t('enter.placeholder')}
                    value={nickname}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && checkState === 'available' && ageConfirmed) submit() }}
                    className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478] focus-visible:border-[#8B7CFF] focus-visible:ring-[#8B7CFF]/30 pr-10 h-12 text-lg"
                    maxLength={20}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {checkState === 'checking' && <Loader2 className="h-4 w-4 animate-spin text-[#919BB0]" />}
                    {checkState === 'available' && <Check className="h-5 w-5 text-[#35C98B]" />}
                    {checkState === 'taken' && <X className="h-5 w-5 text-[#FF647C]" />}
                    {checkState === 'invalid' && <X className="h-5 w-5 text-[#F4B85B]" />}
                  </div>
                </div>
                <div className="min-h-[20px] text-xs">
                  {checkState === 'available' && (
                    <span className="text-[#35C98B]">{t('enter.available')}</span>
                  )}
                  {checkState === 'taken' && (
                    <span className="text-[#FF647C]">{t('enter.taken')}</span>
                  )}
                  {checkState === 'invalid' && checkReason && (
                    <span className="text-[#F4B85B]">{checkReason}</span>
                  )}
                  {checkState === 'idle' && nickname.length === 0 && (
                    <span className="text-[#5C6478]">3–20 characters. Letters, numbers, . _ -</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Checkbox
                  id="age"
                  checked={ageConfirmed}
                  onCheckedChange={(v) => setAgeConfirmed(v === true)}
                  className="border-white/20 data-[state=checked]:bg-[#8B7CFF] data-[state=checked]:border-[#8B7CFF] mt-1"
                />
                <Label htmlFor="age" className="text-sm text-[#919BB0] cursor-pointer leading-snug">
                  {t('enter.ageConfirm')}
                </Label>
              </div>

              <Button
                onClick={submit}
                disabled={submitting || checkState !== 'available' || !ageConfirmed}
                className="w-full h-11 bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold disabled:opacity-40"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : t('enter.button')}
              </Button>

              <div className="flex items-center gap-3 text-xs text-[#5C6478]">
                <div className="flex-1 h-px bg-white/5" />
                or
                <div className="flex-1 h-px bg-white/5" />
              </div>

              <Button
                variant="outline"
                onClick={generateRandom}
                className="w-full h-11 border-white/10 text-white hover:bg-white/5 hover:text-white"
              >
                <Shuffle className="h-4 w-4 mr-2" />
                {t('enter.random')}
              </Button>

              <div className="flex items-center gap-3 text-xs text-[#5C6478]">
                <div className="flex-1 h-px bg-white/5" />
                have an account?
                <div className="flex-1 h-px bg-white/5" />
              </div>

              <Button
                variant="ghost"
                onClick={() => setShowLogin(true)}
                className="w-full h-11 text-[#43D9FF] hover:bg-[#43D9FF]/10 hover:text-[#43D9FF]"
              >
                Log in to existing account
              </Button>
            </div>
          </Card>

          {showLogin && (
            <Card className="os-glass p-6 mt-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-white">Log in</h3>
                  <button onClick={() => setShowLogin(false)} className="text-[#919BB0] hover:text-white text-sm">Cancel</button>
                </div>
                <div className="space-y-2">
                  <Label className="text-[#919BB0] text-sm">Nickname</Label>
                  <Input
                    value={loginNick}
                    onChange={(e) => setLoginNick(e.target.value)}
                    placeholder="admin"
                    className="bg-[#0B0F18] border-white/10 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[#919BB0] text-sm">Password</Label>
                  <Input
                    type="password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="••••••••"
                    className="bg-[#0B0F18] border-white/10 text-white"
                    onKeyDown={(e) => { if (e.key === 'Enter') doLogin() }}
                  />
                </div>
                <Button
                  onClick={doLogin}
                  disabled={loginLoading || !loginNick || !loginPass}
                  className="w-full h-11 bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90 font-semibold disabled:opacity-40"
                >
                  {loginLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Log in'}
                </Button>
                <p className="text-xs text-[#5C6478] text-center">
                  Default admin: nickname <code className="text-[#43D9FF]">admin</code>, password <code className="text-[#43D9FF]">change-me-now</code>
                </p>
              </div>
            </Card>
          )}

          <div className="mt-6 space-y-2">
            <p className="text-xs text-[#919BB0] text-center">
              {t('enter.guest')} · {t('enter.ageNotice')}
            </p>
            <p className="text-xs text-[#5C6478] text-center">
              By entering you agree to the{' '}
              <button onClick={() => navigate({ name: 'terms' })} className="text-[#43D9FF] hover:underline">Terms</button>
              {' '}and{' '}
              <button onClick={() => navigate({ name: 'guidelines' })} className="text-[#43D9FF] hover:underline">Community Guidelines</button>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
