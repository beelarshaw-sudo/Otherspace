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
  MessageSquare, Eye, RotateCcw, Filter,
} from 'lucide-react'
import { toast } from 'sonner'
import { format, formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'

type AdminTab = 'overview' | 'users' | 'rooms' | 'messages' | 'reports' | 'memberships' | 'settings' | 'audit'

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

interface AdminMessage {
  id: string
  content: string
  type: string
  roomId: string | null
  roomName: string | null
  roomSlug: string | null
  roomCategory: string | null
  senderId: string
  senderNickname: string
  senderRole: string
  senderStatus: string
  senderMembershipTier: string
  senderAvatarUrl: string | null
  replyToId: string | null
  editedAt: string | null
  deletedAt: string | null
  deletedBy: string | null
  createdAt: string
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
            <TabsTrigger value="messages" className="data-[state=active]:bg-white/5 text-[#919BB0] data-[state=active]:text-white gap-1.5 px-3">
              <MessageSquare className="h-3.5 w-3.5" /> Messages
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
        <TabsContent value="messages" className="flex-1 overflow-hidden">
          <MessagesTab />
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
  const [editingRoom, setEditingRoom] = useState<AdminRoom | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editCat, setEditCat] = useState('')
  const [editStatus, setEditStatus] = useState('active')
  const [editVisibility, setEditVisibility] = useState('public')
  const [editWelcome, setEditWelcome] = useState('')
  const [editOfficial, setEditOfficial] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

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

  const openEdit = (room: AdminRoom) => {
    setEditingRoom(room)
    setEditName(room.name)
    setEditDesc(room.description ?? '')
    setEditCat(room.category)
    setEditStatus(room.status)
    setEditVisibility('public')
    setEditWelcome('')
    setEditOfficial(room.isOfficial)
  }

  const saveEdit = async () => {
    if (!editingRoom) return
    setSavingEdit(true)
    try {
      const res = await fetch(`/api/admin/rooms/${editingRoom.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim() || null,
          category: editCat.trim(),
          status: editStatus,
          visibility: editVisibility,
          welcomeMessage: editWelcome.trim() || null,
          isOfficial: editOfficial,
        }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`Room "${editName.trim()}" updated`)
      setEditingRoom(null)
      load()
    } catch {
      toast.error('Failed to update room')
    } finally {
      setSavingEdit(false)
    }
  }

  const archiveRoom = async (room: AdminRoom) => {
    if (!window.confirm(`Archive room "${room.name}"? Members will no longer be able to chat here. Data is preserved.`)) return
    try {
      const res = await fetch(`/api/admin/rooms/${room.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success(`Room "${room.name}" archived`)
      load()
    } catch {
      toast.error('Failed to archive room')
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
                  <TableHead className="text-[#919BB0]">Status</TableHead>
                  <TableHead className="text-[#919BB0] text-right">Actions</TableHead>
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
                    <TableCell>
                      <span className={cn(
                        'text-[10px] px-1.5 py-0.5 rounded font-medium uppercase',
                        r.status === 'active' && 'bg-[#35C98B]/15 text-[#35C98B]',
                        r.status === 'archived' && 'bg-[#5C6478]/15 text-[#919BB0]',
                        r.status === 'locked' && 'bg-[#F4B85B]/15 text-[#F4B85B]',
                      )}>{r.status}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[#43D9FF] hover:bg-[#43D9FF]/10" onClick={() => openEdit(r)}>
                          Edit
                        </Button>
                        {r.status !== 'archived' && (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[#FF647C] hover:bg-[#FF647C]/10" onClick={() => archiveRoom(r)}>
                            Archive
                          </Button>
                        )}
                      </div>
                    </TableCell>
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

      <Dialog open={!!editingRoom} onOpenChange={(v) => !v && setEditingRoom(null)}>
        <DialogContent className="bg-[#101522] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">Edit room</DialogTitle>
            <DialogDescription className="text-[#919BB0]">Update room details, status, or visibility. Changes take effect immediately.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto os-scroll pr-1">
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} className="bg-[#0B0F18] border-white/10 text-white" />
            </div>
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Description</Label>
              <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} maxLength={240} className="bg-[#0B0F18] border-white/10 text-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-[#919BB0]">Category</Label>
                <Input value={editCat} onChange={(e) => setEditCat(e.target.value)} maxLength={40} className="bg-[#0B0F18] border-white/10 text-white" />
              </div>
              <div className="space-y-2">
                <Label className="text-[#919BB0]">Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#101522] border-white/10">
                    <SelectItem value="active" className="text-white">Active</SelectItem>
                    <SelectItem value="locked" className="text-white">Locked</SelectItem>
                    <SelectItem value="archived" className="text-white">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-[#919BB0]">Visibility</Label>
                <Select value={editVisibility} onValueChange={setEditVisibility}>
                  <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#101522] border-white/10">
                    <SelectItem value="public" className="text-white">Public</SelectItem>
                    <SelectItem value="private" className="text-white">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[#919BB0]">Official</Label>
                <div className="flex items-center h-9">
                  <Switch checked={editOfficial} onCheckedChange={setEditOfficial} />
                  <span className="ml-2 text-xs text-[#919BB0]">{editOfficial ? 'Yes' : 'No'}</span>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[#919BB0]">Welcome message</Label>
              <Textarea value={editWelcome} onChange={(e) => setEditWelcome(e.target.value)} placeholder="Shown when users join the room" maxLength={500} className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRoom(null)} className="border-white/10 text-white hover:bg-white/5">Cancel</Button>
            <Button onClick={saveEdit} disabled={savingEdit} className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90">
              {savingEdit ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MessagesTab() {
  const { user } = useApp()
  const [messages, setMessages] = useState<AdminMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchSender, setSearchSender] = useState('')
  const [filterRoom, setFilterRoom] = useState('all')
  const [filterType, setFilterType] = useState<'all' | 'text' | 'system'>('all')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [rooms, setRooms] = useState<{ id: string; name: string }[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasSearched, setHasSearched] = useState(false)
  const [selectedMessage, setSelectedMessage] = useState<AdminMessage | null>(null)
  const [deleteReason, setDeleteReason] = useState('')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [messageToDelete, setMessageToDelete] = useState<AdminMessage | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const canModerate = user && ['owner', 'admin', 'global_mod'].includes(user.role)
  const canRestore = user && ['owner', 'admin'].includes(user.role)

  const loadRooms = useCallback(() => {
    fetch('/api/rooms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setRooms((d.rooms ?? []).map((r: any) => ({ id: r.id, name: r.name }))))
      .catch(() => {})
  }, [])

  const runSearch = useCallback((append = false) => {
    if (!append) {
      setLoading(true)
      setNextCursor(null)
    } else {
      setLoadingMore(true)
    }
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (searchSender.trim()) params.set('sender', searchSender.trim())
    if (filterRoom !== 'all') params.set('roomId', filterRoom)
    if (filterType !== 'all') params.set('type', filterType)
    params.set('deleted', String(includeDeleted))
    params.set('limit', '50')
    if (append && nextCursor) params.set('cursor', nextCursor)

    fetch(`/api/admin/messages?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (append) {
          setMessages((prev) => [...prev, ...(d.messages ?? [])])
        } else {
          setMessages(d.messages ?? [])
        }
        setNextCursor(d.nextCursor ?? null)
        setHasSearched(true)
      })
      .catch(() => toast.error('Search failed'))
      .finally(() => {
        setLoading(false)
        setLoadingMore(false)
      })
  }, [searchQ, searchSender, filterRoom, filterType, includeDeleted, nextCursor])

  useEffect(() => { loadRooms() }, [loadRooms])

  // Initial load — show most recent messages across all rooms
  useEffect(() => {
    runSearch(false)
  }, [])

  const onSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    runSearch(false)
  }

  const openDeleteDialog = (msg: AdminMessage) => {
    setMessageToDelete(msg)
    setDeleteReason('')
    setShowDeleteDialog(true)
  }

  const confirmDelete = async () => {
    if (!messageToDelete) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/messages/${messageToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deleteReason.trim() || 'Removed by moderator' }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Message removed')
      // Update locally
      setMessages((prev) => prev.map((m) => m.id === messageToDelete.id ? { ...m, deletedAt: new Date().toISOString(), deletedBy: user?.id ?? null } : m))
      if (selectedMessage?.id === messageToDelete.id) {
        setSelectedMessage((prev) => prev ? { ...prev, deletedAt: new Date().toISOString(), deletedBy: user?.id ?? null } : null)
      }
      setShowDeleteDialog(false)
      setMessageToDelete(null)
    } catch {
      toast.error('Failed to delete message')
    } finally {
      setDeleting(false)
    }
  }

  const restoreMessage = async (msg: AdminMessage) => {
    try {
      const res = await fetch(`/api/admin/messages/${msg.id}`, { method: 'PATCH' })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      toast.success('Message restored')
      setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, deletedAt: null, deletedBy: null } : m))
      if (selectedMessage?.id === msg.id) {
        setSelectedMessage((prev) => prev ? { ...prev, deletedAt: null, deletedBy: null } : null)
      }
    } catch {
      toast.error('Failed to restore')
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Search bar */}
      <form onSubmit={onSubmitSearch} className="p-3 border-b border-white/5 space-y-3">
        <div className="flex gap-2 flex-wrap">
          <div className="flex-1 min-w-[180px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C6478]" />
            <Input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search message content..."
              className="pl-9 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <div className="flex-1 min-w-[140px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C6478]" />
            <Input
              value={searchSender}
              onChange={(e) => setSearchSender(e.target.value)}
              placeholder="Sender nickname..."
              className="pl-9 bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <Button type="submit" disabled={loading} className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90">
            {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Search
          </Button>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <Filter className="h-3 w-3 text-[#5C6478]" />
          <Select value={filterRoom} onValueChange={setFilterRoom}>
            <SelectTrigger className="h-7 w-[160px] bg-[#0B0F18] border-white/10 text-white text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-[#101522] border-white/10">
              <SelectItem value="all" className="text-white">All rooms</SelectItem>
              {rooms.map((r) => (
                <SelectItem key={r.id} value={r.id} className="text-white">{r.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterType} onValueChange={(v) => setFilterType(v as any)}>
            <SelectTrigger className="h-7 w-[120px] bg-[#0B0F18] border-white/10 text-white text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-[#101522] border-white/10">
              <SelectItem value="all" className="text-white">All types</SelectItem>
              <SelectItem value="text" className="text-white">User text</SelectItem>
              <SelectItem value="system" className="text-white">System</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-[#919BB0] cursor-pointer">
            <Switch checked={includeDeleted} onCheckedChange={setIncludeDeleted} />
            Include deleted
          </label>
          <span className="text-[#5C6478] ml-auto">{messages.length} shown{nextCursor ? ' · more available' : ''}</span>
        </div>
      </form>

      {/* Results */}
      <ScrollArea className="flex-1 os-scroll">
        <div className="p-4">
          {loading ? (
            <p className="text-sm text-[#919BB0] text-center py-8">Loading messages...</p>
          ) : messages.length === 0 ? (
            <div className="text-center py-12">
              <MessageSquare className="h-10 w-10 mx-auto text-[#5C6478] mb-3 opacity-50" />
              <p className="text-sm text-[#919BB0]">
                {hasSearched ? 'No messages match your search.' : 'No messages found.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    'p-3 rounded-md border transition cursor-pointer os-ring-hover',
                    m.deletedAt ? 'border-[#FF647C]/20 bg-[#FF647C]/5 opacity-60' : 'border-white/5 bg-[#0B0F18] hover:border-white/10',
                  )}
                  onClick={() => setSelectedMessage(m)}
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-xs font-semibold text-white">{m.senderNickname}</span>
                        {m.senderRole && m.senderRole !== 'user' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#43D9FF]/15 text-[#43D9FF] uppercase">{m.senderRole}</span>
                        )}
                        {m.senderMembershipTier && m.senderMembershipTier !== 'free' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded os-badge-plus uppercase">{m.senderMembershipTier}</span>
                        )}
                        {m.senderStatus === 'suspended' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#F4B85B]/15 text-[#F4B85B] uppercase">Suspended</span>
                        )}
                        {m.senderStatus === 'banned' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#FF647C]/15 text-[#FF647C] uppercase">Banned</span>
                        )}
                        <span className="text-[10px] text-[#5C6478]">
                          {formatDistanceToNow(new Date(m.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <div className={cn(
                        'text-sm break-words',
                        m.deletedAt ? 'text-[#FF647C] italic line-through' : 'text-[#F3F5FA]',
                      )}>
                        {m.content || '(empty)'}
                        {m.editedAt && <span className="text-[10px] text-[#5C6478] ml-1">(edited)</span>}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-[10px] text-[#5C6478]">
                        {m.roomName ? (
                          <span className="flex items-center gap-1">
                            <Hash className="h-2.5 w-2.5" /> {m.roomName}
                          </span>
                        ) : (
                          <span className="text-[#43D9FF]">Private DM</span>
                        )}
                        {m.type === 'system' && <span className="text-[#43D9FF]">SYSTEM</span>}
                        {m.deletedAt && <span className="text-[#FF647C]">DELETED</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-[#43D9FF] hover:bg-[#43D9FF]/10" onClick={() => setSelectedMessage(m)}>
                        <Eye className="h-3 w-3" />
                      </Button>
                      {canModerate && !m.deletedAt && (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[#FF647C] hover:bg-[#FF647C]/10" onClick={() => openDeleteDialog(m)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                      {canRestore && m.deletedAt && (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-[#35C98B] hover:bg-[#35C98B]/10" onClick={() => restoreMessage(m)}>
                          <RotateCcw className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {nextCursor && (
                <div className="pt-2">
                  <Button
                    variant="outline"
                    className="w-full border-white/10 text-white hover:bg-white/5"
                    disabled={loadingMore}
                    onClick={() => runSearch(true)}
                  >
                    {loadingMore ? <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                    Load more
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Message detail dialog */}
      <Dialog open={!!selectedMessage} onOpenChange={(v) => !v && setSelectedMessage(null)}>
        <DialogContent className="bg-[#101522] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-sm">Message details</DialogTitle>
          </DialogHeader>
          {selectedMessage && (
            <div className="space-y-3 text-sm">
              <div className="p-3 rounded bg-[#0B0F18] border border-white/5">
                <div className="text-[#F3F5FA] break-words whitespace-pre-wrap">
                  {selectedMessage.content || '(empty)'}
                </div>
                {selectedMessage.deletedAt && (
                  <div className="mt-2 text-xs text-[#FF647C]">
                    This message was deleted {formatDistanceToNow(new Date(selectedMessage.deletedAt), { addSuffix: true })}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Field label="Message ID" value={selectedMessage.id} />
                <Field label="Type" value={selectedMessage.type} />
                <Field label="Sender" value={`${selectedMessage.senderNickname} (${selectedMessage.senderId})`} />
                <Field label="Sender role" value={selectedMessage.senderRole} />
                <Field label="Sender status" value={selectedMessage.senderStatus} />
                <Field label="Membership" value={selectedMessage.senderMembershipTier} />
                <Field label="Room" value={selectedMessage.roomName ?? 'Private DM'} />
                <Field label="Room ID" value={selectedMessage.roomId ?? '—'} />
                <Field label="Created" value={format(new Date(selectedMessage.createdAt), 'MMM d, yyyy HH:mm:ss')} />
                <Field label="Edited" value={selectedMessage.editedAt ? format(new Date(selectedMessage.editedAt), 'MMM d, yyyy HH:mm:ss') : 'No'} />
                <Field label="Deleted" value={selectedMessage.deletedAt ? format(new Date(selectedMessage.deletedAt), 'MMM d, yyyy HH:mm:ss') : 'No'} />
                <Field label="Deleted by" value={selectedMessage.deletedBy ?? '—'} />
              </div>
              <div className="flex gap-2 pt-2">
                {canModerate && !selectedMessage.deletedAt && (
                  <Button
                    size="sm"
                    className="bg-[#FF647C] text-white hover:bg-[#FF647C]/80"
                    onClick={() => { openDeleteDialog(selectedMessage); setSelectedMessage(null) }}
                  >
                    <Trash2 className="h-3 w-3 mr-1" /> Remove message
                  </Button>
                )}
                {canRestore && selectedMessage.deletedAt && (
                  <Button
                    size="sm"
                    className="bg-[#35C98B] text-white hover:bg-[#35C98B]/80"
                    onClick={() => { restoreMessage(selectedMessage); setSelectedMessage(null) }}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" /> Restore message
                  </Button>
                )}
                <Button size="sm" variant="outline" className="border-white/10 text-white hover:bg-white/5 ml-auto" onClick={() => setSelectedMessage(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="bg-[#101522] border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#FF647C]" /> Remove message
            </DialogTitle>
            <DialogDescription className="text-[#919BB0]">
              The message will be marked as deleted. The action is recorded in the audit log. Original content is preserved in the database for evidence.
            </DialogDescription>
          </DialogHeader>
          {messageToDelete && (
            <div className="space-y-3">
              <div className="p-2.5 rounded bg-[#0B0F18] border border-white/5 text-xs">
                <div className="text-[#919BB0] mb-1">
                  <span className="text-white font-medium">{messageToDelete.senderNickname}</span>
                  {' in '}
                  <span className="text-[#43D9FF]">{messageToDelete.roomName ?? 'DM'}</span>
                </div>
                <div className="text-[#F3F5FA] break-words">{messageToDelete.content.slice(0, 200)}{messageToDelete.content.length > 200 ? '…' : ''}</div>
              </div>
              <div className="space-y-2">
                <Label className="text-[#919BB0] text-xs">Reason (visible in audit log)</Label>
                <Input
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. Spam, harassment, prohibited content"
                  maxLength={500}
                  className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} className="border-white/10 text-white hover:bg-white/5">Cancel</Button>
            <Button onClick={confirmDelete} disabled={deleting} className="bg-[#FF647C] text-white hover:bg-[#FF647C]/80">
              {deleting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Remove message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[#5C6478] uppercase text-[9px] tracking-wider mb-0.5">{label}</div>
      <div className="text-[#F3F5FA] break-all">{value}</div>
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
