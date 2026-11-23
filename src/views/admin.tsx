'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@/components/ui/tabs'
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  ShieldAlert, Users, Hash, Flag, Crown, Settings as SettingsIcon, FileText, Activity,
  Search, Ban, CheckCircle2, AlertTriangle, RefreshCw, Plus, Trash2, Clock,
} from 'lucide-react'
import { toast } from 'sonner'
import { format, formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'

type AdminTab = 'overview' | 'users' | 'rooms' | 'reports' | 'memberships' | 'settings' | 'audit'

interface OverviewMetrics {
  online: number
  dau: number
  wau: number
  mau: number
  totalUsers: number
  totalGuests: number
  totalRegistered: number
  totalRooms: number
  activeRooms: number
  totalMessages: number
  totalConversations: number
  pendingReports: number
  suspendedUsers: number
  premiumMembers: number
  plusMembers: number
  supporterMembers: number
  mrrCents: number
  mrrDisplay: string
}

interface AdminUser {
  id: string
  nickname: string
  accountType: string
  role: string
  status: string
  statusReason?: string | null
  statusUntil?: string | null
  membershipTier: string
  email?: string | null
  createdAt: string
  lastSeenAt: string
  ageConfirmed: boolean
  _count: { messages: number; sessions: number }
}

interface AdminReport {
  id: string
  subjectType: string
  subjectId: string
  reason: string
  description?: string | null
  status: string
  priority?: string
  createdAt: string
  reporter?: { id: string; nickname: string } | null
  subjectUser?: { id: string; nickname: string } | null
}

interface AdminRoom {
  id: string
  slug: string
  name: string
  description: string | null
  category: string
  isOfficial: boolean
  status: string
  createdAt: string
  owner?: { id: string; nickname: string } | null
  _count: { members: number; messages: number }
}

interface AuditLog {
  id: string
  adminId: string
  admin?: { id: string; nickname: string } | null
  action: string
  targetType: string
  targetId: string
  metadata?: string | null
  createdAt: string
}

interface PlatformSettings {
  'platform.name': string
  'platform.tagline': string
  'platform.maintenance_mode': string
  'platform.registration_enabled': string
  'platform.guest_access_enabled': string
  'platform.message_retention_days': string
}

export function AdminView({ tab }: { tab?: string }) {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user } = useApp()
  const [activeTab, setActiveTab] = useState<AdminTab>(
    (['overview','users','rooms','reports','memberships','settings','audit'] as AdminTab[]).includes(tab as AdminTab)
      ? (tab as AdminTab)
      : 'overview',
  )

  // Guard
  if (!user || !['owner','admin','global_mod','support'].includes(user.role)) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#080B12] text-center p-4">
        <ShieldAlert className="h-12 w-12 text-[#FF647C] mb-4" />
        <h1 className="text-xl font-bold text-white">Access denied</h1>
        <p className="text-[#919BB0] mt-2 max-w-md">
          You do not have permission to view this page. Administration tools are restricted to staff.
        </p>
        <Button variant="outline" className="mt-4 border-white/10 text-white hover:bg-white/5" onClick={() => navigate({ name: 'chat' })}>
          Back to chat
        </Button>
      </div>
    )
  }

  const onTabChange = (next: string) => {
    setActiveTab(next as AdminTab)
    navigate({ name: 'admin', tab: next })
  }

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#FF647C]" />
          <h1 className="text-base font-semibold text-white">{t('admin.title')}</h1>
          <span className="text-xs text-[#919BB0] hidden sm:inline">· {user.role}</span>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={onTabChange} className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-white/5 os-glass px-2">
          <TabsList className="bg-transparent h-12 p-0 gap-1 overflow-x-auto">
            <TabsTrigger value="overview" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <Activity className="h-3.5 w-3.5" /> Overview
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <Users className="h-3.5 w-3.5" /> Users
            </TabsTrigger>
            <TabsTrigger value="rooms" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <Hash className="h-3.5 w-3.5" /> Rooms
            </TabsTrigger>
            <TabsTrigger value="reports" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <Flag className="h-3.5 w-3.5" /> Reports
            </TabsTrigger>
            <TabsTrigger value="memberships" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <Crown className="h-3.5 w-3.5" /> Memberships
            </TabsTrigger>
            {user.role === 'owner' || user.role === 'admin' ? (
              <TabsTrigger value="settings" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
                <SettingsIcon className="h-3.5 w-3.5" /> Settings
              </TabsTrigger>
            ) : null}
            {(user.role === 'owner' || user.role === 'admin') && (
              <TabsTrigger value="audit" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
                <FileText className="h-3.5 w-3.5" /> Audit
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="overview" className="flex-1 overflow-hidden">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="users" className="flex-1 overflow-hidden">
          <UsersTab />
        </TabsContent>
        <TabsContent value="rooms" className="flex-1 overflow-hidden">
          <RoomsTab />
        </TabsContent>
        <TabsContent value="reports" className="flex-1 overflow-hidden">
          <ReportsTab />
        </TabsContent>
        <TabsContent value="memberships" className="flex-1 overflow-hidden">
          <MembershipsTab />
        </TabsContent>
        {(user.role === 'owner' || user.role === 'admin') && (
          <TabsContent value="settings" className="flex-1 overflow-hidden">
            <SettingsTab />
          </TabsContent>
        )}
        {(user.role === 'owner' || user.role === 'admin') && (
          <TabsContent value="audit" className="flex-1 overflow-hidden">
            <AuditTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

function OverviewTab() {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setMetrics(d))
      .catch(() => toast.error('Failed to load metrics'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  if (loading || !metrics) {
    return (
      <div className="flex items-center justify-center h-full">
        <RefreshCw className="h-5 w-5 animate-spin text-[#919BB0]" />
      </div>
    )
  }

  const cards: { label: string; value: number | string; accent?: string; sub?: string }[] = [
    { label: 'Online now', value: metrics.online, accent: '#35C98B' },
    { label: 'Daily active', value: metrics.dau, accent: '#43D9FF' },
    { label: 'Weekly active', value: metrics.wau, accent: '#43D9FF' },
    { label: 'Monthly active', value: metrics.mau, accent: '#8B7CFF' },
    { label: 'Total users', value: metrics.totalUsers },
    { label: 'Guests', value: metrics.totalGuests },
    { label: 'Registered', value: metrics.totalRegistered },
    { label: 'Messages sent', value: metrics.totalMessages },
    { label: 'Conversations', value: metrics.totalConversations },
    { label: 'Total rooms', value: metrics.totalRooms },
    { label: 'Active rooms', value: metrics.activeRooms },
    { label: 'Pending reports', value: metrics.pendingReports, accent: metrics.pendingReports > 0 ? '#FF647C' : undefined },
    { label: 'Suspended', value: metrics.suspendedUsers, accent: metrics.suspendedUsers > 0 ? '#F4B85B' : undefined },
    { label: 'PLUS members', value: metrics.plusMembers, accent: '#8B7CFF' },
    { label: 'SUPPORTER members', value: metrics.supporterMembers, accent: '#F4B85B' },
    { label: 'MRR', value: metrics.mrrDisplay, accent: '#35C98B' },
  ]

  return (
    <ScrollArea className="h-full os-scroll">
      <div className="p-4 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Platform metrics</h2>
          <Button size="sm" variant="outline" onClick={load} className="border-white/10 text-white hover:bg-white/5">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {cards.map((c) => (
            <Card key={c.label} className="os-glass p-4">
              <div className="text-xs text-[#919BB0] uppercase tracking-wider">{c.label}</div>
              <div
                className="text-2xl font-bold mt-1"
                style={{ color: c.accent ?? '#F3F5FA' }}
              >
                {typeof c.value === 'number' ? c.value.toLocaleString() : c.value}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </ScrollArea>
  )
}

function UsersTab() {
  const t = useT()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [roleFilter, setRoleFilter] = useState<string>('')
  const [actionTarget, setActionTarget] = useState<AdminUser | null>(null)
  const [actionType, setActionType] = useState<'suspend' | 'ban' | 'restore' | 'setRole'>('suspend')

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (roleFilter) params.set('role', roleFilter)
    setLoading(true)
    fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setUsers(d.users ?? []))
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoading(false))
  }, [query, statusFilter, roleFilter])

  useEffect(() => {
    const debounce = setTimeout(load, 300)
    return () => clearTimeout(debounce)
  }, [load])

  const openAction = (u: AdminUser, action: 'suspend' | 'ban' | 'restore' | 'setRole') => {
    setActionTarget(u)
    setActionType(action)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-white/5 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C6478]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.search.nick')}
            className="pl-9 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
          />
        </div>
        <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-full sm:w-36 bg-[#0B0F18] border-white/10 text-white">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-[#101522] border-white/10">
            <SelectItem value="all" className="text-white">All statuses</SelectItem>
            <SelectItem value="active" className="text-white">Active</SelectItem>
            <SelectItem value="suspended" className="text-white">Suspended</SelectItem>
            <SelectItem value="banned" className="text-white">Banned</SelectItem>
          </SelectContent>
        </Select>
        <Select value={roleFilter || 'all'} onValueChange={(v) => setRoleFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-full sm:w-36 bg-[#0B0F18] border-white/10 text-white">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent className="bg-[#101522] border-white/10">
            <SelectItem value="all" className="text-white">All roles</SelectItem>
            <SelectItem value="user" className="text-white">User</SelectItem>
            <SelectItem value="room_mod" className="text-white">Room mod</SelectItem>
            <SelectItem value="support" className="text-white">Support</SelectItem>
            <SelectItem value="global_mod" className="text-white">Global mod</SelectItem>
            <SelectItem value="admin" className="text-white">Admin</SelectItem>
            <SelectItem value="owner" className="text-white">Owner</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ScrollArea className="flex-1 os-scroll">
        <div className="p-4">
          {loading ? (
            <p className="text-sm text-[#919BB0] text-center">{t('common.loading')}</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-[#919BB0] text-center py-8">No users match.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-white/5">
                  <TableHead className="text-[#919BB0]">Nickname</TableHead>
                  <TableHead className="text-[#919BB0]">Account</TableHead>
                  <TableHead className="text-[#919BB0]">Role</TableHead>
                  <TableHead className="text-[#919BB0]">Status</TableHead>
                  <TableHead className="text-[#919BB0] hidden md:table-cell">Created</TableHead>
                  <TableHead className="text-[#919BB0] hidden lg:table-cell">Last seen</TableHead>
                  <TableHead className="text-[#919BB0] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id} className="border-white/5">
                    <TableCell className="text-white font-medium">
                      {u.nickname}
                      {u.membershipTier !== 'free' && (
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] font-semibold align-middle">
                          {u.membershipTier.toUpperCase()}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-[#919BB0] capitalize">{u.accountType}</TableCell>
                    <TableCell className="text-[#919BB0] capitalize">{u.role}</TableCell>
                    <TableCell>
                      <span className={cn(
                        'text-xs px-1.5 py-0.5 rounded capitalize',
                        u.status === 'active' ? 'bg-[#35C98B]/15 text-[#35C98B]' :
                        u.status === 'suspended' ? 'bg-[#F4B85B]/15 text-[#F4B85B]' :
                        u.status === 'banned' ? 'bg-[#FF647C]/15 text-[#FF647C]' :
                        'bg-white/5 text-[#919BB0]',
                      )}>{u.status}</span>
                    </TableCell>
                    <TableCell className="text-[#919BB0] text-xs hidden md:table-cell">
                      {format(new Date(u.createdAt), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="text-[#919BB0] text-xs hidden lg:table-cell">
                      {u.lastSeenAt ? formatDistanceToNow(new Date(u.lastSeenAt), { addSuffix: true }) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        {u.status === 'active' && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => openAction(u, 'suspend')} className="h-7 px-2 text-[#F4B85B] hover:bg-[#F4B85B]/10 text-xs">
                              {t('admin.suspend')}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openAction(u, 'ban')} className="h-7 px-2 text-[#FF647C] hover:bg-[#FF647C]/10 text-xs">
                              {t('admin.ban')}
                            </Button>
                          </>
                        )}
                        {(u.status === 'suspended' || u.status === 'banned') && (
                          <Button size="sm" variant="ghost" onClick={() => openAction(u, 'restore')} className="h-7 px-2 text-[#35C98B] hover:bg-[#35C98B]/10 text-xs">
                            {t('admin.restore')}
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => openAction(u, 'setRole')} className="h-7 px-2 text-[#43D9FF] hover:bg-[#43D9FF]/10 text-xs">
                          Role
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </ScrollArea>

      {actionTarget && (
        <ActionDialog
          user={actionTarget}
          action={actionType}
          onClose={() => setActionTarget(null)}
          onSubmitted={() => {
            setActionTarget(null)
            load()
          }}
        />
      )}
    </div>
  )
}

function ActionDialog({
  user, action, onClose, onSubmitted,
}: {
  user: AdminUser
  action: 'suspend' | 'ban' | 'restore' | 'setRole'
  onClose: () => void
  onSubmitted: () => void
}) {
  const [reason, setReason] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [role, setRole] = useState(user.role)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    setSubmitting(true)
    try {
      const body: any = { action }
      if (action === 'suspend' || action === 'ban') body.reason = reason.trim() || null
      if (action === 'suspend' && durationMinutes) body.durationMinutes = Number(durationMinutes)
      if (action === 'setRole') body.role = role
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`Action ${action} applied to ${user.nickname}`)
      onSubmitted()
    } catch {
      toast.error('Failed to apply action')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="bg-[#101522] border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white capitalize">{action} — {user.nickname}</DialogTitle>
          <DialogDescription className="text-[#919BB0]">
            {action === 'suspend' && 'Temporarily restrict the user from chat and messaging.'}
            {action === 'ban' && 'Permanently revoke access. The user will not be able to log in.'}
            {action === 'restore' && 'Restore the user to active status.'}
            {action === 'setRole' && 'Change the user\'s role. Higher roles grant more permissions.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {(action === 'suspend' || action === 'ban') && (
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Reason (visible to user)</Label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Repeated guideline violations"
                maxLength={500}
                className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
              />
            </div>
          )}
          {action === 'suspend' && (
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Duration (minutes, optional)</Label>
              <Input
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 60 — leave blank for indefinite"
                className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
              />
              <p className="text-xs text-[#5C6478]">60 min = 1 hour · 1440 = 1 day · 10080 = 1 week</p>
            </div>
          )}
          {action === 'setRole' && (
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#101522] border-white/10">
                  <SelectItem value="user" className="text-white">User</SelectItem>
                  <SelectItem value="room_mod" className="text-white">Room moderator</SelectItem>
                  <SelectItem value="support" className="text-white">Support</SelectItem>
                  <SelectItem value="global_mod" className="text-white">Global moderator</SelectItem>
                  <SelectItem value="admin" className="text-white">Admin</SelectItem>
                  <SelectItem value="owner" className="text-white">Owner</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="border-white/10 text-white hover:bg-white/5">Cancel</Button>
          <Button
            onClick={submit}
            disabled={submitting}
            className={cn(
              action === 'ban' ? 'bg-[#FF647C] text-white hover:bg-[#FF647C]/80' :
              action === 'suspend' ? 'bg-[#F4B85B] text-[#080B12] hover:bg-[#F4B85B]/80' :
              action === 'restore' ? 'bg-[#35C98B] text-[#080B12] hover:bg-[#35C98B]/80' :
              'bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90',
            )}
          >
            {submitting ? 'Applying...' : `Confirm ${action}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RoomsTab() {
  const [rooms, setRooms] = useState<AdminRoom[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newCat, setNewCat] = useState('general')

  const load = useCallback(() => {
    fetch('/api/admin/rooms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setRooms(d.rooms ?? []))
      .catch(() => toast.error('Failed to load rooms'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const createRoom = async () => {
    if (newName.trim().length < 3) {
      toast.error('Name must be at least 3 characters')
      return
    }
    try {
      const res = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() || null, category: newCat }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`Room ${newName.trim()} created`)
      setNewName('')
      setNewDesc('')
      setCreating(false)
      load()
    } catch {
      toast.error('Failed to create room')
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-white/5 flex items-center justify-between">
        <p className="text-sm text-[#919BB0]">{rooms.length} rooms total</p>
        <Button size="sm" onClick={() => setCreating(true)} className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90">
          <Plus className="h-3.5 w-3.5" /> New room
        </Button>
      </div>

      <ScrollArea className="flex-1 os-scroll">
        <div className="p-4">
          {loading ? (
            <p className="text-sm text-[#919BB0] text-center">Loading...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-white/5">
                  <TableHead className="text-[#919BB0]">Name</TableHead>
                  <TableHead className="text-[#919BB0]">Category</TableHead>
                  <TableHead className="text-[#919BB0]">Owner</TableHead>
                  <TableHead className="text-[#919BB0]">Members</TableHead>
                  <TableHead className="text-[#919BB0]">Messages</TableHead>
                  <TableHead className="text-[#919BB0]">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.map((r) => (
                  <TableRow key={r.id} className="border-white/5">
                    <TableCell className="text-white font-medium">
                      {r.name}
                      {r.isOfficial && <span className="ml-1.5 text-[9px] text-[#43D9FF]">OFFICIAL</span>}
                    </TableCell>
                    <TableCell className="text-[#919BB0] capitalize">{r.category}</TableCell>
                    <TableCell className="text-[#919BB0]">{r.owner?.nickname ?? '—'}</TableCell>
                    <TableCell className="text-[#919BB0]">{r._count.members}</TableCell>
                    <TableCell className="text-[#919BB0]">{r._count.messages}</TableCell>
                    <TableCell className="text-[#919BB0] text-xs">{format(new Date(r.createdAt), 'MMM d, yyyy')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </ScrollArea>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="bg-[#101522] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle className="text-white">Create official room</DialogTitle>
            <DialogDescription className="text-[#919BB0]">Official rooms are public and curated by the platform.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Anime Lounge" maxLength={40} className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]" />
            </div>
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Description</Label>
              <Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="What is this room about?" maxLength={240} className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]" />
            </div>
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Category</Label>
              <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="general" className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)} className="border-white/10 text-white hover:bg-white/5">Cancel</Button>
            <Button onClick={createRoom} className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ReportsTab() {
  const [reports, setReports] = useState<AdminReport[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'pending' | 'resolved' | 'dismissed' | 'all'>('pending')

  const load = useCallback(() => {
    setLoading(true)
    fetch(`/api/admin/reports?status=${filter}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setReports(d.reports ?? []))
      .catch(() => toast.error('Failed to load reports'))
      .finally(() => setLoading(false))
  }, [filter])

  useEffect(() => {
    // Loading state is set synchronously inside `load` so the UI reflects the
    // new filter immediately while the fetch is in flight.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const resolve = async (id: string, status: 'resolved' | 'dismissed', resolution: string) => {
    try {
      const res = await fetch(`/api/admin/reports/${id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, resolution }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`Report ${status}`)
      load()
    } catch {
      toast.error('Failed to resolve report')
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-white/5 flex items-center gap-2">
        {(['pending', 'resolved', 'dismissed', 'all'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              'px-3 py-1.5 rounded-md text-xs font-medium capitalize transition border',
              filter === s
                ? 'bg-gradient-to-r from-[#8B7CFF]/20 to-[#43D9FF]/20 border-[#8B7CFF]/40 text-white'
                : 'bg-[#0B0F18] border-white/5 text-[#919BB0]',
            )}
          >
            {s}
          </button>
        ))}
      </div>

      <ScrollArea className="flex-1 os-scroll">
        <div className="p-4 space-y-3 max-w-3xl mx-auto">
          {loading ? (
            <p className="text-sm text-[#919BB0] text-center">Loading...</p>
          ) : reports.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="h-10 w-10 mx-auto text-[#35C98B] mb-2" />
              <p className="text-sm text-[#919BB0]">No {filter} reports.</p>
            </div>
          ) : (
            reports.map((r) => (
              <Card key={r.id} className="os-glass p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold',
                      r.priority === 'critical' ? 'bg-[#FF647C]/15 text-[#FF647C]' : 'bg-white/5 text-[#919BB0]',
                    )}>{r.priority ?? 'normal'}</span>
                    <span className="text-xs text-[#919BB0] capitalize">{r.reason}</span>
                    <span className="text-xs text-[#5C6478]">· {r.subjectType}</span>
                  </div>
                  <span className="text-[10px] text-[#5C6478]">{formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</span>
                </div>
                {r.description && <p className="text-sm text-white">{r.description}</p>}
                <div className="mt-2 text-xs text-[#919BB0] space-y-0.5">
                  {r.reporter && <div>Reporter: <span className="text-white">{r.reporter.nickname}</span></div>}
                  {r.subjectUser && <div>Subject: <span className="text-white">{r.subjectUser.nickname}</span></div>}
                  <div className="font-mono text-[#5C6478]">ID: {r.subjectId}</div>
                </div>
                {r.status === 'pending' && (
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        const res = window.prompt('Resolution note (optional)') ?? ''
                        resolve(r.id, 'resolved', res)
                      }}
                      className="h-7 px-3 bg-[#35C98B] text-[#080B12] hover:bg-[#35C98B]/80 text-xs"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const res = window.prompt('Dismissal note (optional)') ?? ''
                        resolve(r.id, 'dismissed', res)
                      }}
                      className="h-7 px-3 border-white/10 text-[#919BB0] hover:text-[#FF647C] hover:border-[#FF647C]/40 text-xs"
                    >
                      <AlertTriangle className="h-3 w-3" /> Dismiss
                    </Button>
                  </div>
                )}
                {r.status !== 'pending' && (
                  <div className="mt-3 text-xs">
                    <span className={cn(
                      'px-1.5 py-0.5 rounded capitalize',
                      r.status === 'resolved' ? 'bg-[#35C98B]/15 text-[#35C98B]' : 'bg-[#FF647C]/15 text-[#FF647C]',
                    )}>{r.status}</span>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function MembershipsTab() {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null)

  useEffect(() => {
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setMetrics(d))
      .catch(() => {})
  }, [])

  return (
    <ScrollArea className="h-full os-scroll">
      <div className="p-4 max-w-3xl mx-auto space-y-4">
        <Card className="os-glass p-5">
          <h2 className="text-lg font-semibold text-white mb-3">Membership summary</h2>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-3 rounded-md bg-white/5">
              <div className="text-2xl font-bold text-[#8B7CFF]">{metrics?.plusMembers ?? '—'}</div>
              <div className="text-xs text-[#919BB0] mt-1">PLUS</div>
            </div>
            <div className="text-center p-3 rounded-md bg-white/5">
              <div className="text-2xl font-bold text-[#F4B85B]">{metrics?.supporterMembers ?? '—'}</div>
              <div className="text-xs text-[#919BB0] mt-1">SUPPORTER</div>
            </div>
            <div className="text-center p-3 rounded-md bg-white/5">
              <div className="text-2xl font-bold text-[#35C98B]">{metrics?.premiumMembers ?? '—'}</div>
              <div className="text-xs text-[#919BB0] mt-1">Total premium</div>
            </div>
          </div>
        </Card>
        <Card className="os-glass p-5">
          <h2 className="text-lg font-semibold text-white mb-2">Revenue</h2>
          <div className="text-3xl font-bold text-[#35C98B]">{metrics?.mrrDisplay ?? '—'}</div>
          <p className="text-xs text-[#919BB0] mt-1">Monthly recurring revenue (current month, succeeded payments only).</p>
        </Card>
        <Card className="os-glass p-5">
          <h2 className="text-lg font-semibold text-white mb-2">Subscription management</h2>
          <p className="text-sm text-[#919BB0]">
            Per-subscription detail (cancel, refund, extend) is available via the payment provider dashboard in production.
            In this sandbox, subscriptions auto-activate when users upgrade via the membership page.
          </p>
        </Card>
      </div>
    </ScrollArea>
  )
}

function SettingsTab() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)

  const load = useCallback(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setSettings(d.settings))
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const patch = async (key: keyof PlatformSettings, value: string) => {
    setSavingKey(key)
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: [{ key, value }] }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      setSettings((prev) => prev ? { ...prev, [key]: value } : prev)
      toast.success(`${key} updated`)
    } catch {
      toast.error('Failed to update setting')
    } finally {
      setSavingKey(null)
    }
  }

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center h-full">
        <RefreshCw className="h-5 w-5 animate-spin text-[#919BB0]" />
      </div>
    )
  }

  return (
    <ScrollArea className="h-full os-scroll">
      <div className="p-4 max-w-2xl mx-auto space-y-4">
        <Card className="os-glass p-5">
          <h2 className="text-lg font-semibold text-white mb-4">Platform settings</h2>
          <div className="space-y-4">
            <SettingRow
              title="Maintenance mode"
              desc="Temporarily block non-admin users from entering the platform."
              checked={settings['platform.maintenance_mode'] === 'true'}
              disabled={savingKey === 'platform.maintenance_mode'}
              onCheckedChange={(v) => patch('platform.maintenance_mode', v ? 'true' : 'false')}
            />
            <SettingRow
              title="Registration enabled"
              desc="Allow new users to claim nicknames."
              checked={settings['platform.registration_enabled'] === 'true'}
              disabled={savingKey === 'platform.registration_enabled'}
              onCheckedChange={(v) => patch('platform.registration_enabled', v ? 'true' : 'false')}
            />
            <SettingRow
              title="Guest access"
              desc="Allow guest (no email) entry."
              checked={settings['platform.guest_access_enabled'] === 'true'}
              disabled={savingKey === 'platform.guest_access_enabled'}
              onCheckedChange={(v) => patch('platform.guest_access_enabled', v ? 'true' : 'false')}
            />
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Message retention (days)</Label>
              <div className="flex gap-2">
                <Input
                  value={settings['platform.message_retention_days']}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9]/g, '')
                    setSettings((prev) => prev ? { ...prev, 'platform.message_retention_days': v } : prev)
                  }}
                  className="bg-[#0B0F18] border-white/10 text-white w-32"
                />
                <Button
                  variant="outline"
                  disabled={savingKey === 'platform.message_retention_days'}
                  onClick={() => patch('platform.message_retention_days', settings['platform.message_retention_days'])}
                  className="border-white/10 text-white hover:bg-white/5"
                >
                  Save
                </Button>
              </div>
              <p className="text-xs text-[#5C6478]">Messages older than this many days may be purged (cron-dependent).</p>
            </div>
          </div>
        </Card>
      </div>
    </ScrollArea>
  )
}

function SettingRow({ title, desc, checked, onCheckedChange, disabled }: {
  title: string
  desc: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-sm text-white font-medium">{title}</div>
        <p className="text-xs text-[#919BB0] mt-0.5">{desc}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="data-[state=checked]:bg-[#8B7CFF] data-[state=unchecked]:bg-white/10"
      />
    </div>
  )
}

function AuditTab() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/admin/audit?limit=100', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => toast.error('Failed to load audit logs'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <ScrollArea className="h-full os-scroll">
      <div className="p-4 max-w-4xl mx-auto">
        <h2 className="text-lg font-semibold text-white mb-3">Recent admin actions</h2>
        {loading ? (
          <p className="text-sm text-[#919BB0] text-center">Loading...</p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-[#919BB0] text-center py-8">No audit logs yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5">
                <TableHead className="text-[#919BB0]">Time</TableHead>
                <TableHead className="text-[#919BB0]">Admin</TableHead>
                <TableHead className="text-[#919BB0]">Action</TableHead>
                <TableHead className="text-[#919BB0]">Target</TableHead>
                <TableHead className="text-[#919BB0] hidden md:table-cell">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id} className="border-white/5">
                  <TableCell className="text-[#919BB0] text-xs whitespace-nowrap">
                    <Clock className="h-3 w-3 inline mr-1" />
                    {formatDistanceToNow(new Date(l.createdAt), { addSuffix: true })}
                  </TableCell>
                  <TableCell className="text-white">{l.admin?.nickname ?? 'system'}</TableCell>
                  <TableCell className="text-white font-mono text-xs">{l.action}</TableCell>
                  <TableCell className="text-[#919BB0] text-xs">
                    <span className="capitalize">{l.targetType}</span>
                    <div className="font-mono text-[#5C6478]">{l.targetId.slice(0, 8)}</div>
                  </TableCell>
                  <TableCell className="text-[#919BB0] text-xs hidden md:table-cell">
                    {l.metadata ? (
                      <pre className="font-mono text-[10px] max-w-xs overflow-hidden text-ellipsis whitespace-nowrap">{l.metadata}</pre>
                    ) : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </ScrollArea>
  )
}
