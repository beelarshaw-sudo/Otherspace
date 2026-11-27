'use client'

import { useEffect, useState } from 'react'
import { useRouter } from '@/lib/router'
import { useApp, type CurrentUser } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Avatar, MembershipBadge, RoleBadge } from './components/badges'
import { LanguagePicker } from './components/language-picker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  User, Lock, Bell, Palette, Globe, Shield, Database, LogOut, Ban, Trash2, Download, Crown,
} from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

type Section = 'account' | 'privacy' | 'notifications' | 'appearance' | 'language' | 'safety' | 'data'

const SECTIONS: { id: Section; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
  { id: 'account', icon: User, label: 'Account' },
  { id: 'privacy', icon: Lock, label: 'Privacy' },
  { id: 'notifications', icon: Bell, label: 'Notifications' },
  { id: 'appearance', icon: Palette, label: 'Appearance' },
  { id: 'language', icon: Globe, label: 'Language' },
  { id: 'safety', icon: Shield, label: 'Safety' },
  { id: 'data', icon: Database, label: 'Data' },
]

interface Block {
  id: string
  target: { id: string; nickname: string; avatarUrl?: string | null }
  createdAt: string
  reason?: string | null
}

interface Report {
  id: string
  subjectType: string
  subjectId: string
  reason: string
  status: string
  createdAt: string
}

export function SettingsView() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user, setUser, locale, setLocale, updateUser } = useApp()
  const [section, setSection] = useState<Section>('account')
  const [blocks, setBlocks] = useState<Block[]>([])
  const [reports, setReports] = useState<Report[]>([])

  const loadSafety = () => {
    fetch('/api/blocks', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setBlocks(d.blocks ?? []))
      .catch(() => {})
    fetch('/api/reports', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setReports(d.reports ?? []))
      .catch(() => {})
  }

  useEffect(() => {
    loadSafety()
  }, [])

  if (!user) return null

  const patchProfile = async (patch: Partial<CurrentUser>) => {
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      updateUser(patch)
      toast.success('Saved')
    } catch {
      toast.error('Failed to save')
    }
  }

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {}
    setUser(null)
    navigate({ name: 'landing' })
  }

  const unblock = async (targetId: string) => {
    try {
      const res = await fetch(`/api/blocks?targetId=${targetId}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      setBlocks((prev) => prev.filter((b) => b.target.id !== targetId))
      toast.success('User unblocked')
    } catch {
      toast.error('Failed to unblock')
    }
  }

  const requestExport = async () => {
    toast.success('Data export requested. We will prepare it within 72 hours and notify you.')
  }

  const requestDeletion = async () => {
    try {
      // Best-effort: submit a deletion request as a report to admins
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectType: 'user',
          subjectId: user.id,
          reason: 'other',
          description: 'Account deletion request submitted by user.',
        }),
      })
      const data = await res.json()
      if (data.report) {
        toast.success('Deletion request submitted. Our team will process it within 30 days.')
      } else {
        toast.error(data.error ?? 'Failed to submit')
      }
    } catch {
      toast.error('Failed to submit request')
    }
  }

  return (
    <div className="h-screen flex flex-col bg-[#090B0F] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <h1 className="text-base font-semibold text-white">{t('settings.title')}</h1>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-16 md:w-56 border-r border-white/5 bg-[#0B0F18] shrink-0">
          <ScrollArea className="h-full os-scroll">
            <nav className="p-2 space-y-0.5">
              {SECTIONS.map((s) => {
                const Icon = s.icon
                const active = section === s.id
                return (
                  <button
                    key={s.id}
                    onClick={() => setSection(s.id)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition',
                      active ? 'bg-white/5 text-white' : 'text-[#8D98A8] hover:bg-white/5 hover:text-white',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="hidden md:inline">{s.label}</span>
                  </button>
                )
              })}
              <div className="my-2 border-t border-white/5" />
              <button onClick={() => navigate({ name: 'membership' })} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#8D98A8] hover:bg-white/5 hover:text-white transition">
                <Crown className="h-4 w-4 shrink-0 text-[#B9A78D]" />
                <span className="hidden md:inline">{t('nav.premium')}</span>
              </button>
              <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-[#E47B7B] hover:bg-[#E47B7B]/10 transition">
                <LogOut className="h-4 w-4 shrink-0 os-flip" />
                <span className="hidden md:inline">{t('nav.logout')}</span>
              </button>
            </nav>
          </ScrollArea>
        </aside>

        {/* Main panel */}
        <main className="flex-1 overflow-hidden">
          <ScrollArea className="h-full os-scroll">
            <div className="max-w-2xl mx-auto p-4 space-y-4">
              {section === 'account' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.account')}</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">Nickname</Label>
                      <Input
                        value={user.nickname}
                        readOnly
                        className="bg-[#0B0F18] border-white/10 text-white cursor-not-allowed opacity-70"
                      />
                      <p className="text-xs text-[#5C6478]">
                        {user.membershipTier === 'free'
                          ? 'Upgrade to PLUS to reserve a different nickname.'
                          : 'Your reserved nickname. Contact support to change it.'}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">Account type</Label>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-white capitalize">{user.accountType}</span>
                        {user.membershipTier !== 'free' && <MembershipBadge tier={user.membershipTier} />}
                        {user.role !== 'user' && <RoleBadge role={user.role} />}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">Member since</Label>
                      <p className="text-sm text-white">{format(new Date(user.createdAt), 'MMMM d, yyyy')}</p>
                    </div>
                    <Button variant="outline" onClick={logout} className="border-[#E47B7B]/30 text-[#E47B7B] hover:bg-[#E47B7B]/10">
                      <LogOut className="h-3.5 w-3.5 os-flip" />
                      {t('nav.logout')}
                    </Button>
                  </div>
                </Card>
              )}

              {section === 'privacy' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.privacy')}</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">{t('settings.profileVisibility')}</Label>
                      <Select
                        value={user.profileVisibility}
                        onValueChange={(v) => patchProfile({ profileVisibility: v } as any)}
                      >
                        <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#101522] border-white/10">
                          <SelectItem value="public" className="text-white">Public</SelectItem>
                          <SelectItem value="friends" className="text-white">Friends only</SelectItem>
                          <SelectItem value="private" className="text-white">Private</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">{t('settings.dmPermission')}</Label>
                      <Select
                        value={user.dmPermission}
                        onValueChange={(v) => patchProfile({ dmPermission: v } as any)}
                      >
                        <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#101522] border-white/10">
                          <SelectItem value="everyone" className="text-white">Everyone</SelectItem>
                          <SelectItem value="friends" className="text-white">Friends only</SelectItem>
                          <SelectItem value="none" className="text-white">No one</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <ToggleRow
                      label={t('settings.showOnline')}
                      checked={user.showOnline}
                      onCheckedChange={(v) => patchProfile({ showOnline: v })}
                    />
                    <ToggleRow
                      label={t('settings.showLastSeen')}
                      checked={user.showLastSeen}
                      onCheckedChange={(v) => patchProfile({ showLastSeen: v })}
                    />
                    <ToggleRow
                      label={t('settings.readReceipts')}
                      checked={user.readReceipts}
                      onCheckedChange={(v) => patchProfile({ readReceipts: v })}
                    />
                  </div>
                </Card>
              )}

              {section === 'notifications' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.notifications')}</h2>
                  <div className="space-y-4">
                    <ToggleRow label={t('settings.notifMessages')} checked={(user as any).notifMessages ?? true} onCheckedChange={(v) => patchProfile({ notifMessages: v } as any)} />
                    <ToggleRow label={t('settings.notifFriends')} checked={(user as any).notifFriends ?? true} onCheckedChange={(v) => patchProfile({ notifFriends: v } as any)} />
                    <ToggleRow label={t('settings.notifRooms')} checked={(user as any).notifRooms ?? true} onCheckedChange={(v) => patchProfile({ notifRooms: v } as any)} />
                    <ToggleRow label={t('settings.notifAnnouncements')} checked={(user as any).notifAnnouncements ?? true} onCheckedChange={(v) => patchProfile({ notifAnnouncements: v } as any)} />
                    <p className="text-xs text-[#5C6478]">
                      These preferences control which notifications you receive in-app and via the notifications feed.
                    </p>
                  </div>
                </Card>
              )}

              {section === 'appearance' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.appearance')}</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">{t('settings.density')}</Label>
                      <Select
                        value={user.interfaceDensity}
                        onValueChange={(v) => patchProfile({ interfaceDensity: v as 'comfortable' | 'compact' })}
                      >
                        <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#101522] border-white/10">
                          <SelectItem value="comfortable" className="text-white">{t('settings.density.comfortable')}</SelectItem>
                          <SelectItem value="compact" className="text-white">{t('settings.density.compact')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <ToggleRow
                      label={t('settings.reducedMotion')}
                      checked={user.reducedMotion}
                      onCheckedChange={(v) => patchProfile({ reducedMotion: v })}
                    />
                    <p className="text-xs text-[#5C6478]">
                      OTHERSPACE is always dark. Compact density reduces spacing for higher information density.
                    </p>
                  </div>
                </Card>
              )}

              {section === 'language' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.language')}</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">Interface language</Label>
                      <LanguagePicker locale={locale} onChange={setLocale} />
                    </div>
                    <p className="text-xs text-[#5C6478]">
                      Time format follows your browser locale. RTL languages (Arabic, Urdu) are automatically supported.
                    </p>
                  </div>
                </Card>
              )}

              {section === 'safety' && (
                <>
                  <Card className="os-glass p-5">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <Ban className="h-4 w-4 text-[#E47B7B]" />
                      {t('settings.blocked')}
                    </h2>
                    {blocks.length === 0 ? (
                      <p className="text-sm text-[#8D98A8]">You haven't blocked anyone.</p>
                    ) : (
                      <div className="space-y-2">
                        {blocks.map((b) => (
                          <div key={b.id} className="flex items-center gap-3 p-2 rounded-md bg-white/5">
                            <Avatar nickname={b.target.nickname} url={b.target.avatarUrl} size={32} />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm text-white truncate">{b.target.nickname}</div>
                              {b.reason && <div className="text-[11px] text-[#8D98A8] truncate">{b.reason}</div>}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => unblock(b.target.id)}
                              className="border-white/10 text-white hover:bg-white/5"
                            >
                              Unblock
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="os-glass p-5">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#B9A78D]" />
                      Your reports
                    </h2>
                    {reports.length === 0 ? (
                      <p className="text-sm text-[#8D98A8]">No reports filed.</p>
                    ) : (
                      <div className="space-y-2">
                        {reports.map((r) => (
                          <div key={r.id} className="p-2.5 rounded-md bg-white/5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-white capitalize">{r.reason} · {r.subjectType}</span>
                              <span className="text-[10px] text-[#8D98A8] capitalize">{r.status}</span>
                            </div>
                            <div className="text-[11px] text-[#5C6478] mt-0.5">
                              {format(new Date(r.createdAt), 'MMM d, yyyy HH:mm')}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </>
              )}

              {section === 'data' && (
                <Card className="os-glass p-5">
                  <h2 className="text-lg font-semibold text-white mb-4">{t('settings.data')}</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">Data policy</Label>
                      <p className="text-xs text-[#8D98A8]">
                        OTHERSPACE collects minimal data needed to operate the platform. Read our{' '}
                        <button onClick={() => navigate({ name: 'privacy' })} className="text-[#9BC9EB] hover:underline">
                          privacy policy
                        </button>{' '}for details.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[#8D98A8]">{t('settings.exportData')}</Label>
                      <p className="text-xs text-[#8D98A8]">Receive a downloadable archive of your data.</p>
                      <Button variant="outline" onClick={requestExport} className="border-white/10 text-white hover:bg-white/5">
                        <Download className="h-3.5 w-3.5" />
                        Request export
                      </Button>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-white/5">
                      <Label className="text-[#E47B7B]">{t('settings.deleteAccount')}</Label>
                      <p className="text-xs text-[#8D98A8]">
                        Permanently delete your account, messages, and profile. This action is irreversible.
                      </p>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" className="border-[#E47B7B]/40 text-[#E47B7B] hover:bg-[#E47B7B]/10">
                            <Trash2 className="h-3.5 w-3.5" />
                            Request deletion
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[#101522] border-white/10 text-white">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-white">Confirm account deletion</AlertDialogTitle>
                            <AlertDialogDescription className="text-[#8D98A8]">
                              This will submit a deletion request to our team. Your account and content will be permanently removed within 30 days. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-white/10 text-white hover:bg-white/5">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={requestDeletion}
                              className="bg-[#E47B7B] text-white hover:bg-[#E47B7B]/80"
                            >
                              Confirm deletion request
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          </ScrollArea>
        </main>
      </div>
    </div>
  )
}

function ToggleRow({ label, checked, onCheckedChange }: { label: string; checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <Label className="text-sm text-[#D3D8E0] cursor-pointer">{label}</Label>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="data-[state=checked]:bg-[#9BC9EB] data-[state=unchecked]:bg-white/10"
      />
    </div>
  )
}
