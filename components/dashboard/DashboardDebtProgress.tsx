import Link from 'next/link'
import { ArrowDownRight, ArrowRight, Landmark } from 'lucide-react'
import { Card } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import type { DebtOverview } from '@/lib/debt-overview'

function Figure({ label, amount, positive = false }: { label: string; amount: number; positive?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-gray-500">{label}</p>
      <p className={`mt-1 truncate text-sm font-semibold tabular-nums ${positive ? 'text-success' : ''}`}>{formatCurrency(amount)}</p>
    </div>
  )
}

export function DashboardDebtProgress({ overview }: { overview: DebtOverview }) {
  return (
    <section aria-labelledby="debt-progress-title" className="space-y-2">
      <div className="flex items-end justify-between px-1">
        <div>
          <h3 id="debt-progress-title" className="text-base font-bold">Debt progress</h3>
          <p className="text-xs text-gray-500">{overview.activeCount ? `${overview.activeCount} active ${overview.activeCount === 1 ? 'debt' : 'debts'}` : 'Keep loans and debts together'}</p>
        </div>
        <Link href="/accounts?section=loans" className="native-press inline-flex min-h-10 items-center gap-1 rounded-full px-2 text-xs font-semibold text-primary">{overview.activeCount ? 'View details' : 'Add debt'} <ArrowRight size={14} aria-hidden /></Link>
      </div>
      {overview.activeCount ? (
        <Card className="p-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            <Figure label="Principal left" amount={overview.principalOutstanding} />
            <Figure label="Monthly debt payments" amount={overview.monthlyPayments} />
            <Figure label="Principal paid this month" amount={overview.principalReduced} positive />
            <Figure label="Known future interest" amount={overview.scheduledFutureInterest} />
          </div>
          {overview.forOthers.count > 0 && <p className="mt-3 text-xs text-gray-600">Not included: {formatCurrency(overview.forOthers.principalOutstanding)} principal and {formatCurrency(overview.forOthers.monthlyPayments)} a month that others pay back. <Link href="/income" className="font-medium text-primary">See who owes you</Link></p>}
          <p className="mt-3 border-t border-border pt-2 text-[11px] text-gray-500">
            Future interest is estimated from lender or fixed-EMI schedules; debts without a schedule are excluded. <Link href="/accounts?section=loans" className="font-medium text-primary">Review schedules</Link>
          </p>
        </Card>
      ) : (
        <Link href="/accounts?section=loans" className="native-press block">
          <Card className="flex items-center gap-3 p-4 transition-colors hover:bg-surface-offset">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Landmark size={18} aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Add a loan or debt</span><span className="mt-0.5 block text-xs text-gray-500">See EMIs, principal, and interest together.</span></span>
            <ArrowDownRight size={17} className="text-primary" aria-hidden />
          </Card>
        </Link>
      )}
    </section>
  )
}
