/**
 * OTHERSPACE - Client-side i18n hook
 */
'use client'
import { useApp } from './app-store'
import { t as translate, type Locale } from './i18n'

export function useT() {
  const locale = useApp((s) => s.locale)
  return (key: string, vars?: Record<string, string | number>) => translate(locale as Locale, key, vars)
}

export function useLocale() {
  return useApp((s) => s.locale)
}

export function useSetLocale() {
  return useApp((s) => s.setLocale)
}
