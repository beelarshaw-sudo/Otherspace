'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from '@/lib/router'
import { useApp } from '@/lib/app-store'
import { useT } from '@/lib/use-i18n'
import { Avatar, MembershipBadge, RoleBadge } from './components/badges'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  ArrowLeft, MessageSquare, UserPlus, UserCheck, ShieldAlert, Ban, Edit2, MapPin, Languages, Heart, CalendarDays, Save,
} from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'

interface ProfileData {
  id: string
  nickname: string
  bio?: string | null
  avatarUrl?: string | null
  avatarFrame?: string | null
  profileTheme?: string | null
  country?: string | null
  languages: string[]
  interests: string[]
  membershipTier: string
  role: string
  accountType: string
  profileVisibility?: string
  showLastSeen?: boolean
  lastSeenAt?: string | null
  createdAt: string
  status: string
}

type FriendStatus = 'none' | 'friends' | 'incoming' | 'outgoing'

export function ProfileView({ nickname }: { nickname?: string }) {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  const { user, updateUser } = useApp()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [friendStatus, setFriendStatus] = useState<FriendStatus>('none')
  const [isSelf, setIsSelf] = useState(false)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const target = nickname ?? user?.nickname

  const load = useCallback(async () => {
    if (!target) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      // If viewing own profile and no nickname provided, use /api/profile
      if (!nickname && user) {
        const res = await fetch('/api/profile', { cache: 'no-store' })
        const data = await res.json()
        if (data.user) {
          setProfile(data.user as ProfileData)
          setIsSelf(true)
          return
        }
      }
      const res = await fetch(`/api/profile/${encodeURIComponent(target)}`, { cache: 'no-store' })
      if (res.status === 403) {
        const data = await res.json()
        if (data.private) {
          toast.error('This profile is private.')
          setProfile(null)
          return
        }
      }
      if (res.status === 404) {
        toast.error('User not found.')
        setProfile(null)
        return
      }
      const data = await res.json()
      if (data.user) {
        setProfile(data.user as ProfileData)
        setFriendStatus(data.friendStatus ?? 'none')
        setIsSelf(!!data.isSelf)
      }
    } catch {
      toast.error('Failed to load profile')
    } finally {
      setLoading(false)
    }
  }, [target, nickname, user])

  useEffect(() => {
    load()
  }, [load])

  const addFriend = async () => {
    if (!profile) return
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: profile.id }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      if (data.autoAccepted) {
        setFriendStatus('friends')
        toast.success(`You are now friends with ${profile.nickname}`)
      } else {
        setFriendStatus('outgoing')
        toast.success('Friend request sent')
      }
    } catch {
      toast.error('Failed to send friend request')
    }
  }

  const messageUser = async () => {
    if (!profile) return
    try {
      // Look for existing conversation
      const listRes = await fetch('/api/conversations', { cache: 'no-store' })
      const listData = await listRes.json()
      const existing = (listData.conversations ?? []).find((c: any) => c.otherUser?.id === profile.id)
      if (existing) {
        navigate({ name: 'messages', conversationId: existing.conversationId })
        return
      }
      // Start a new one
      const startRes = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: profile.id, message: 'Hi!' }),
      })
      const startData = await startRes.json()
      if (startData.error) {
        toast.error(startData.error)
        return
      }
      if (startData.conversationId) {
        navigate({ name: 'messages', conversationId: startData.conversationId })
      } else {
        toast.success('Message request sent')
      }
    } catch {
      toast.error('Failed to start conversation')
    }
  }

  const blockUser = async () => {
    if (!profile) return
    if (!window.confirm(`Block ${profile.nickname}? They will not be able to message you or see your profile.`)) return
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: profile.id }),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return
      }
      setBlocked(true)
      toast.success(`${profile.nickname} blocked`)
    } catch {
      toast.error('Failed to block user')
    }
  }

  const reportUser = async () => {
    if (!profile) return
    const reason = window.prompt('Report reason: harassment | threat | hate | sexual | scam | spam | illegal | other')
    if (!reason) return
    const description = window.prompt('Add details (optional)') ?? ''
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectType: 'user', subjectId: profile.id, reason, description }),
      })
      const data = await res.json()
      if (data.report) toast.success('Report submitted. Thank you.')
      else toast.error(data.error ?? 'Failed to submit report')
    } catch {
      toast.error('Failed to submit report')
    }
  }

  const saveProfile = async (patch: any) => {
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (data.error) {
        toast.error(data.error)
        return false
      }
      if (user) updateUser(patch)
      toast.success('Profile updated')
      load()
      return true
    } catch {
      toast.error('Failed to update profile')
      return false
    }
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="os-shimmer w-32 h-1 rounded-full" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#080B12]">
        <p className="text-[#919BB0]">Profile not found.</p>
        <Button variant="outline" className="mt-4 border-white/10 text-white hover:bg-white/5" onClick={() => navigate({ name: 'chat' })}>
          <ArrowLeft className="h-4 w-4 os-flip" /> Back to chat
        </Button>
      </div>
    )
  }

  const isOwnProfile = isSelf || (user && profile.id === user.id)

  return (
    <div className="h-screen flex flex-col bg-[#080B12] overflow-hidden">
      <header className="flex items-center justify-between h-14 px-4 border-b border-white/5 os-glass-strong shrink-0">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-9 w-9 text-[#919BB0]" onClick={() => navigate({ name: 'chat' })}>
            <ArrowLeft className="h-4 w-4 os-flip" />
          </Button>
          <h1 className="text-base font-semibold text-white">{isOwnProfile ? t('nav.profile') : 'Profile'}</h1>
        </div>
        {isOwnProfile && (
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} className="border-white/10 text-white hover:bg-white/5">
            <Edit2 className="h-3.5 w-3.5" />
            {t('profile.edit')}
          </Button>
        )}
      </header>

      <ScrollArea className="flex-1 os-scroll">
        <div className="max-w-3xl mx-auto p-4 space-y-4">
          {/* Profile header */}
          <Card className="os-glass p-6 os-ring-hover">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Avatar
                nickname={profile.nickname}
                url={profile.avatarUrl}
                size={88}
                tier={profile.membershipTier}
                frame={profile.avatarFrame}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-2xl font-bold text-white truncate">{profile.nickname}</h2>
                  <MembershipBadge tier={profile.membershipTier} />
                  {profile.role && profile.role !== 'user' && <RoleBadge role={profile.role} />}
                </div>
                <div className="text-sm text-[#919BB0] mt-1 flex items-center gap-1.5">
                  <span className="capitalize">{profile.accountType}</span>
                  <span>·</span>
                  <span className="capitalize">{profile.membershipTier}</span>
                  {profile.status === 'suspended' && (
                    <>
                      <span>·</span>
                      <span className="text-[#F4B85B]">Suspended</span>
                    </>
                  )}
                </div>
                {profile.bio && (
                  <p className="text-sm text-[#F3F5FA] mt-3 leading-relaxed">{profile.bio}</p>
                )}
              </div>
            </div>

            {/* Action buttons */}
            {!isOwnProfile && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={messageUser}
                  className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {t('profile.message')}
                </Button>
                {friendStatus === 'none' && !blocked && (
                  <Button size="sm" variant="outline" onClick={addFriend} className="border-white/10 text-white hover:bg-white/5">
                    <UserPlus className="h-3.5 w-3.5" />
                    {t('profile.addFriend')}
                  </Button>
                )}
                {friendStatus === 'outgoing' && (
                  <Button size="sm" variant="outline" disabled className="border-white/10 text-[#919BB0]">
                    <UserCheck className="h-3.5 w-3.5" />
                    Request sent
                  </Button>
                )}
                {friendStatus === 'incoming' && (
                  <Button size="sm" variant="outline" onClick={() => navigate({ name: 'friends' })} className="border-[#43D9FF]/40 text-[#43D9FF] hover:bg-[#43D9FF]/10">
                    <UserCheck className="h-3.5 w-3.5" />
                    Accept request
                  </Button>
                )}
                {friendStatus === 'friends' && (
                  <Button size="sm" variant="outline" disabled className="border-[#35C98B]/40 text-[#35C98B]">
                    <Heart className="h-3.5 w-3.5" />
                    Friends
                  </Button>
                )}
                {!blocked ? (
                  <Button size="sm" variant="ghost" onClick={blockUser} className="text-[#919BB0] hover:text-[#F4B85B] hover:bg-[#F4B85B]/10">
                    <Ban className="h-3.5 w-3.5" />
                    {t('profile.block')}
                  </Button>
                ) : (
                  <span className="text-xs text-[#F4B85B] px-3 py-1 rounded bg-[#F4B85B]/10">Blocked</span>
                )}
                <Button size="sm" variant="ghost" onClick={reportUser} className="text-[#919BB0] hover:text-[#FF647C] hover:bg-[#FF647C]/10">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {t('profile.report')}
                </Button>
              </div>
            )}
          </Card>

          {/* Details grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="os-glass p-4">
              <h3 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1.5">
                <CalendarDays className="h-3 w-3" />
                {t('profile.joined')}
              </h3>
              <p className="text-sm text-white">
                {format(new Date(profile.createdAt), 'MMMM d, yyyy')}
              </p>
            </Card>

            {profile.country && (
              <Card className="os-glass p-4">
                <h3 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1.5">
                  <MapPin className="h-3 w-3" />
                  {t('profile.country')}
                </h3>
                <p className="text-sm text-white">{profile.country}</p>
              </Card>
            )}

            {profile.languages && profile.languages.length > 0 && (
              <Card className="os-glass p-4">
                <h3 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1.5">
                  <Languages className="h-3 w-3" />
                  {t('profile.languages')}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {profile.languages.map((l) => (
                    <span key={l} className="text-xs px-2 py-0.5 rounded-md bg-[#8B7CFF]/10 border border-[#8B7CFF]/20 text-[#8B7CFF]">{l}</span>
                  ))}
                </div>
              </Card>
            )}

            {profile.interests && profile.interests.length > 0 && (
              <Card className="os-glass p-4">
                <h3 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-2 flex items-center gap-1.5">
                  <Heart className="h-3 w-3" />
                  {t('profile.interests')}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {profile.interests.map((i) => (
                    <span key={i} className="text-xs px-2 py-0.5 rounded-md bg-[#43D9FF]/10 border border-[#43D9FF]/20 text-[#43D9FF]">{i}</span>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Membership card */}
          <Card className="os-glass p-4">
            <h3 className="text-xs uppercase tracking-wider text-[#5C6478] font-semibold mb-2">
              {t('profile.membership')}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium capitalize text-white">{profile.membershipTier}</span>
              <MembershipBadge tier={profile.membershipTier} />
              {isOwnProfile && profile.membershipTier === 'free' && (
                <Button size="sm" variant="link" className="text-[#43D9FF] p-0 h-auto ml-auto" onClick={() => navigate({ name: 'membership' })}>
                  Upgrade →
                </Button>
              )}
            </div>
          </Card>
        </div>
      </ScrollArea>

      {isOwnProfile && (
        <EditProfileDialog
          key={`${profile.id}-${editOpen}`}
          open={editOpen}
          onOpenChange={setEditOpen}
          profile={profile}
          onSave={saveProfile}
        />
      )}
    </div>
  )
}

function EditProfileDialog({
  open,
  onOpenChange,
  profile,
  onSave,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  profile: ProfileData
  onSave: (patch: any) => Promise<boolean>
}) {
  const t = useT()
  const [bio, setBio] = useState(profile.bio ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? '')
  const [country, setCountry] = useState(profile.country ?? '')
  const [languages, setLanguages] = useState(profile.languages.join(', '))
  const [interests, setInterests] = useState(profile.interests.join(', '))
  const [profileVisibility, setProfileVisibility] = useState(profile.profileVisibility ?? 'public')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    const ok = await onSave({
      bio: bio.trim() || null,
      avatarUrl: avatarUrl.trim() || null,
      country: country.trim() || null,
      languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
      interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
      profileVisibility,
    })
    setSaving(false)
    if (ok) onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#101522] border-white/10 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-white">{t('profile.edit')}</DialogTitle>
          <DialogDescription className="text-[#919BB0]">
            Update how others see you on OTHERSPACE.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto os-scroll pr-1">
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Bio</Label>
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short bio about yourself"
              maxLength={500}
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
            <p className="text-[10px] text-[#5C6478] text-right">{bio.length}/500</p>
          </div>
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Avatar URL</Label>
            <Input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Country</Label>
            <Input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Japan"
              maxLength={60}
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Languages (comma separated)</Label>
            <Input
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="English, Japanese"
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Interests (comma separated)</Label>
            <Input
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              placeholder="Music, Gaming, Photography"
              className="bg-[#0B0F18] border-white/10 text-white placeholder:text-[#5C6478]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[#919BB0]">Profile visibility</Label>
            <Select value={profileVisibility} onValueChange={setProfileVisibility}>
              <SelectTrigger className="bg-[#0B0F18] border-white/10 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#101522] border-white/10">
                <SelectItem value="public" className="text-white">Public — anyone can view</SelectItem>
                <SelectItem value="friends" className="text-white">Friends only</SelectItem>
                <SelectItem value="private" className="text-white">Private — hidden</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="border-white/10 text-white hover:bg-white/5">
            {t('common.cancel')}
          </Button>
          <Button onClick={save} disabled={saving} className="bg-gradient-to-r from-[#8B7CFF] to-[#43D9FF] text-[#080B12] hover:opacity-90">
            <Save className="h-3.5 w-3.5" />
            {t('profile.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
