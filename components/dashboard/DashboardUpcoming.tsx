import Link from 'next/link'
import { ArrowDownLeft, Check, CreditCard } from 'lucide-react'
import { Card } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'

export type PlanItem = {
  id: string
  name: string
  date: string
  kind: 'INCOME' | 'PAYMENT'
  amount: number
  reservedAmount: number
  isEssential: boolean
  status: string
  reserves?: 'FULL' | 'MINIMUM' | 'NONE'
  plannedExtraAmount?: number
  projectedBalance: number
  cover?: { by: string; mode: 'EXCLUDE' | 'UNTIL_RECEIVED'; share: number; received: number; outstanding: number }
}

const dateText = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

function coverText({ amount, cover }: PlanItem) {
  if (!cover) return ''
  if (cover.outstanding === 0) return `${cover.by} has paid you`
  if (cover.mode === 'UNTIL_RECEIVED') return `For ${cover.by} · counted until they pay`
  return amount > cover.share ? `Your share ${formatCurrency(amount - cover.share)}` : `For ${cover.by} · not counted`
}

export function DashboardUpcoming({ items }: { items: PlanItem[] }) {
  const upcoming = items.filter(item => item.status !== 'OVERDUE').slice(0, 6)

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between px-1">
        <div><h3 className="text-lg font-bold tracking-tight">Coming up</h3><p className="text-xs text-gray-500">Money in and commitments, by date</p></div>
        <Link href="/payments" className="text-xs font-semibold text-primary">Payments</Link>
      </div>
      {upcoming.length ? <div className="space-y-2">{upcoming.map(item => {
        const description = item.kind === 'INCOME' ? 'Expected income' : item.cover ? coverText(item) : !item.isEssential ? 'Optional · not reserved' : item.reserves === 'MINIMUM' ? `${item.reservedAmount - (item.plannedExtraAmount ?? 0) > 0 ? 'Minimum due' : 'Minimum paid'}${item.plannedExtraAmount ? ' + priority payoff' : ''}` : item.plannedExtraAmount ? 'Required + priority payoff' : 'Required payment'
        const plannedAmount = item.kind === 'INCOME' || item.cover ? item.amount : item.reservedAmount
        return (
          <Card key={item.id} className="flex items-center gap-3 p-3.5 sm:p-4">
            <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${item.kind === 'INCOME' ? 'bg-success/10 text-success' : 'bg-surface-offset text-gray-600'}`}>
              {item.kind === 'INCOME' ? <ArrowDownLeft size={18} aria-hidden /> : <CreditCard size={17} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.name}</span><span className="mt-0.5 block truncate text-xs text-gray-500">{dateText(item.date)} · {description}</span></span>
            <span className={`shrink-0 text-sm font-bold tabular-nums ${item.kind === 'INCOME' ? 'text-success' : ''}`}>{item.kind === 'INCOME' ? '+' : '−'}{formatCurrency(plannedAmount)}</span>
          </Card>
        )
      })}</div> : <Card className="p-8 text-center"><Check className="mx-auto text-primary" aria-hidden /><p className="mt-2 font-semibold">Nothing else scheduled</p><p className="mt-1 text-xs text-gray-500">Review any overdue items above or add income and commitments.</p></Card>}
    </div>
  )
}
