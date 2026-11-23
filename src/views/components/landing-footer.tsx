'use client'

import { useRouter } from '@/lib/router'
import { useT } from '@/lib/use-i18n'
import { Logo } from './logo'
import { Shield } from 'lucide-react'

export function LandingFooter() {
  const t = useT()
  const navigate = useRouter((s) => s.navigate)
  return (
    <footer className="border-t border-white/5 mt-auto bg-[#06080E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2">
            <Logo />
            <p className="text-sm text-[#919BB0] mt-3 max-w-xs leading-relaxed">
              {t('brand.tagline')}
            </p>
            <p className="text-xs text-[#919BB0] mt-3 flex items-center gap-1">
              <Shield className="h-3 w-3" />
              18+ platform. Self-declared age confirmation.
            </p>
          </div>
          <FooterCol title={t('nav.explore')} items={[
            { label: t('nav.rooms'), route: { name: 'rooms' } as const },
            { label: t('footer.pricing'), route: { name: 'pricing' } as const },
            { label: t('footer.about'), route: { name: 'about' } as const },
            { label: t('footer.contact'), route: { name: 'contact' } as const },
          ]} navigate={navigate} />
          <FooterCol title="Safety" items={[
            { label: t('footer.guidelines'), route: { name: 'guidelines' } as const },
            { label: t('footer.safety'), route: { name: 'safety' } as const },
          ]} navigate={navigate} />
          <FooterCol title="Legal" items={[
            { label: t('footer.privacy'), route: { name: 'privacy' } as const },
            { label: t('footer.terms'), route: { name: 'terms' } as const },
          ]} navigate={navigate} />
        </div>
        <div className="mt-10 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[#919BB0]">© {new Date().getFullYear()} OTHERSPACE. {t('footer.rights')}</p>
          <p className="text-xs text-[#919BB0]">Built with Next.js, Prisma, Socket.IO</p>
        </div>
      </div>
    </footer>
  )
}

function FooterCol({ title, items, navigate }: {
  title: string
  items: { label: string; route: any }[]
  navigate: (r: any) => void
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-white uppercase tracking-wider">{title}</h3>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.label}>
            <button onClick={() => navigate(i.route)} className="text-sm text-[#919BB0] hover:text-white transition">
              {i.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
