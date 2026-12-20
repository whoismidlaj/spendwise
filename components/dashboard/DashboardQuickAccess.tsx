import Link from 'next/link'
import { ArrowDownLeft, ArrowRight, CreditCard, Landmark, Sparkles, Wallet } from 'lucide-react'
import { Card } from '@/components/ui'

const links = [
  { href: '/accounts?section=loans', label: 'Loans & debt', hint: 'EMIs and balances', icon: Landmark, tint: 'bg-primary-light text-primary' },
  { href: '/accounts?section=cards', label: 'Cards', hint: 'Bills and limits', icon: CreditCard, tint: 'bg-info/10 text-info' },
  { href: '/income', label: 'Income', hint: 'Paydays and goals', icon: ArrowDownLeft, tint: 'bg-success/10 text-success' },
  { href: '/accounts?section=banks', label: 'Accounts', hint: 'Adjust balances', icon: Wallet, tint: 'bg-warning/10 text-warning' },
]

export function DashboardQuickAccess() {
  return (
    <div className="space-y-3">
      <div className="px-1"><h3 className="text-lg font-bold tracking-tight">Quick access</h3><p className="text-xs text-gray-500">Jump to what you want to manage</p></div>
      <div className="grid grid-cols-2 gap-2.5">
        {links.map(({ href, label, hint, icon: Icon, tint }) => <Link key={href} href={href}>
          <Card className="h-full p-3.5 transition hover:-translate-y-0.5 hover:shadow-md"><span className={`grid h-9 w-9 place-items-center rounded-xl ${tint}`}><Icon size={17} aria-hidden /></span><p className="mt-3 text-sm font-semibold">{label}</p><p className="mt-0.5 text-[11px] text-gray-500">{hint}</p></Card>
        </Link>)}
      </div>
      <Link href="/ask" className="block">
        <Card className="native-press bg-primary-light p-4 transition-colors hover:brightness-[.98]">
          <div className="flex items-center gap-3"><Sparkles className="shrink-0 text-primary" size={18} aria-hidden /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Need a second opinion?</p><p className="mt-1 text-xs leading-5 text-gray-600">Ask about your plan, a debt payoff, or a savings goal.</p></div><span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">Ask <ArrowRight size={14} aria-hidden /></span></div>
        </Card>
      </Link>
    </div>
  )
}
