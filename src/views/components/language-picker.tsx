'use client'

import { useState } from 'react'
import { useT } from '@/lib/use-i18n'
import { useApp } from '@/lib/app-store'
import { LOCALE_NAMES, type Locale, RTL_LOCALES } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Globe, Check } from 'lucide-react'

export function LanguagePicker({
  locale,
  onChange,
}: {
  locale: Locale
  onChange: (l: Locale) => void
}) {
  const t = useT()
  const setUserLocale = useApp((s) => s.setUser)
  const current = useApp((s) => s.user)
  const [open, setOpen] = useState(false)

  const handleChange = async (l: Locale) => {
    onChange(l)
    // If logged in, persist to profile
    if (current) {
      try {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale: l }),
        })
      } catch {}
    }
  }

  return (
    <Select value={locale} onValueChange={(v) => handleChange(v as Locale)}>
      <SelectTrigger className="w-[140px] h-9 bg-[#0B0F18] border-white/10 text-white text-sm">
        <Globe className="h-3.5 w-3.5 mr-2 text-[#8D98A8]" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="bg-[#101522] border-white/10">
        {(Object.keys(LOCALE_NAMES) as Locale[]).map((l) => (
          <SelectItem key={l} value={l} className="text-white focus:bg-white/5">
            <span className="flex items-center gap-2">
              {RTL_LOCALES.includes(l) && <span className="text-[10px] text-[#9BC9EB]">RTL</span>}
              {LOCALE_NAMES[l]}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
