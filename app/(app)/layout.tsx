'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { mainNavigation as tabs } from '@/components/layout/navigation'
import { TopBar } from '@/components/layout/TopBar'
import { CurrencyGate } from '@/components/layout/CurrencyGate'
import { cn } from '@/lib/utils'
import { SlidingIndicator } from '@/components/ui'


const pageTitles: Record<string, string> = {
  '/dashboard': 'Plan',
  '/payments': 'Payments',
  '/accounts': 'Accounts',
  '/income': 'Income',
  '/expenses': 'Expenses',
  '/settings': 'Settings',
  '/settings/ai': 'AI provider',
  '/ask': 'Ask Spendwise',
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const title = pageTitles[pathname] ?? 'Spendwise'
  const activeTab = tabs.findIndex(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
  return (
    <div className={cn('app-shell flex min-w-0 flex-col overflow-x-hidden', pathname === '/ask' && 'ask-shell')}>
      <TopBar title={title} />
      <div className="top-bar-spacer shrink-0" aria-hidden="true" />
      <main key={pathname} className={cn("native-scroll native-route min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto", pathname === '/ask' ? 'ask-route overflow-y-hidden' : 'safe-bottom')}>
        <CurrencyGate>{children}</CurrencyGate>
      </main>
      {pathname !== '/ask' && <nav aria-label="Main" className="mobile-bottom-nav fixed left-0 right-0 z-50 print:hidden">
          <div className="mobile-dock relative mx-auto flex h-[68px] max-w-lg items-center overflow-hidden rounded-full border border-border/80 bg-surface-card/90 px-2 shadow-[0_10px_40px_rgba(15,23,42,0.14)] backdrop-blur-2xl">
          {activeTab >= 0 && <SlidingIndicator index={activeTab} count={tabs.length} inset="1rem" className="inset-y-1.5 left-2 rounded-full bg-primary/10 shadow-none" />}
            {tabs.map(({ href, icon: Icon, label }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'native-press relative z-10 min-h-[54px] min-w-0 flex-1 flex flex-col items-center justify-center gap-1 rounded-2xl px-1 text-gray-600 transition-colors',
                    active && 'text-primary'
                  )}
                >
                  <Icon size={19} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
                  <span className="whitespace-nowrap text-[10px] font-semibold">{label}</span>
                </Link>
              )
            })}
          </div>
      </nav>}
    </div>
  )
}
