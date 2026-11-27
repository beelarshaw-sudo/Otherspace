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
            <stop stopColor="#9BC9EB" />
            <stop offset="1" stopColor="#B9A78D" />
          </linearGradient>
        </defs>
        {/* Outer ring */}
        <circle cx="16" cy="16" r="14" stroke="url(#os-logo-g)" strokeWidth="1" opacity="0.3" />
        {/* Connection lines (nodes) */}
        <line x1="16" y1="2" x2="16" y2="30" stroke="url(#os-logo-g)" strokeWidth="0.5" opacity="0.2" />
        <line x1="2" y1="16" x2="30" y2="16" stroke="url(#os-logo-g)" strokeWidth="0.5" opacity="0.2" />
        <line x1="6" y1="6" x2="26" y2="26" stroke="url(#os-logo-g)" strokeWidth="0.5" opacity="0.15" />
        <line x1="26" y1="6" x2="6" y2="26" stroke="url(#os-logo-g)" strokeWidth="0.5" opacity="0.15" />
        {/* Inner sphere */}
        <circle cx="16" cy="16" r="8" stroke="url(#os-logo-g)" strokeWidth="1.2" opacity="0.5" />
        <circle cx="16" cy="16" r="3" fill="url(#os-logo-g)" />
        {/* Node dots */}
        <circle cx="16" cy="2" r="1" fill="#9BC9EB" />
        <circle cx="30" cy="16" r="1" fill="#B9A78D" />
        <circle cx="16" cy="30" r="1" fill="#9BC9EB" />
        <circle cx="2" cy="16" r="1" fill="#B9A78D" />
        <circle cx="6" cy="6" r="0.8" fill="#9BC9EB" opacity="0.6" />
        <circle cx="26" cy="6" r="0.8" fill="#B9A78D" opacity="0.6" />
        <circle cx="26" cy="26" r="0.8" fill="#9BC9EB" opacity="0.6" />
        <circle cx="6" cy="26" r="0.8" fill="#B9A78D" opacity="0.6" />
      </svg>
      <span className="font-display text-base font-semibold tracking-[0.15em] text-[#D3D8E0]">OTHERSPACE</span>
    </div>
  )
}
