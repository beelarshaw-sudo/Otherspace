'use client'

import { cn } from '@/lib/utils'

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <div className={cn('flex items-center gap-2 select-none', className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <defs>
          <linearGradient id="os-logo-g" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8B7CFF" />
            <stop offset="1" stopColor="#43D9FF" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="14" stroke="url(#os-logo-g)" strokeWidth="1.5" opacity="0.4" />
        <circle cx="16" cy="16" r="9" stroke="url(#os-logo-g)" strokeWidth="1.5" opacity="0.7" />
        <circle cx="16" cy="16" r="3.5" fill="url(#os-logo-g)" />
        <circle cx="16" cy="2" r="1.2" fill="#43D9FF" />
        <circle cx="30" cy="16" r="1.2" fill="#8B7CFF" />
        <circle cx="16" cy="30" r="1.2" fill="#43D9FF" />
        <circle cx="2" cy="16" r="1.2" fill="#8B7CFF" />
      </svg>
      <span className="text-lg font-semibold tracking-[0.18em] os-gradient-text">OTHERSPACE</span>
    </div>
  )
}
