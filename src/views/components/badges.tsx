'use client'

import { cn } from '@/lib/utils'

export function MembershipBadge({ tier, className }: { tier: string; className?: string }) {
  if (tier === 'plus') {
    return (
      <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold os-badge-plus', className)}>
        PLUS
      </span>
    )
  }
  if (tier === 'supporter') {
    return (
      <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold os-badge-supporter', className)}>
        SUPPORTER
      </span>
    )
  }
  return null
}

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  if (role === 'owner' || role === 'admin') {
    return (
      <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold os-badge-admin', className)}>
        {role.toUpperCase()}
      </span>
    )
  }
  if (role === 'global_mod' || role === 'room_mod') {
    return (
      <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold os-badge-mod', className)}>
        MOD
      </span>
    )
  }
  if (role === 'support') {
    return (
      <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#1B2233] text-[#43D9FF] border border-[#43D9FF]/30', className)}>
        SUPPORT
      </span>
    )
  }
  return null
}

const AVATAR_GRADIENTS = [
  'from-[#8B7CFF] to-[#43D9FF]',
  'from-[#43D9FF] to-[#35C98B]',
  'from-[#F4B85B] to-[#FF647C]',
  'from-[#FF647C] to-[#8B7CFF]',
  'from-[#35C98B] to-[#43D9FF]',
  'from-[#8B7CFF] to-[#FF647C]',
]

function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function Avatar({
  nickname,
  url,
  size = 36,
  tier,
  frame,
  className,
}: {
  nickname: string
  url?: string | null
  size?: number
  tier?: string
  frame?: string | null
  className?: string
}) {
  const gradient = AVATAR_GRADIENTS[hashString(nickname) % AVATAR_GRADIENTS.length]
  const initial = nickname.charAt(0).toUpperCase()
  const frameClass =
    frame === 'gold' || frame === 'plus' ? 'os-border-premium' :
    frame === 'supporter' ? 'os-border-premium' : ''
  return (
    <div
      className={cn('relative rounded-full overflow-hidden shrink-0', frameClass, className)}
      style={{ width: size, height: size }}
    >
      {url ? (
        <img src={url} alt={nickname} className="w-full h-full object-cover" />
      ) : (
        <div className={cn('w-full h-full flex items-center justify-center font-semibold text-white bg-gradient-to-br', gradient)} style={{ fontSize: size * 0.4 }}>
          {initial}
        </div>
      )}
    </div>
  )
}
