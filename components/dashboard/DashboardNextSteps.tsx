import Link from 'next/link'
import { AlertCircle, ArrowRight, CalendarClock, CheckCircle2, CircleAlert, Wallet } from 'lucide-react'
import { Card } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'

export type NextStep = {
  id: string
  title: string
  detail: string
  href: string
  kind: 'urgent' | 'attention' | 'normal'
}

export function DashboardNextSteps({ steps, lowestBalance }: { steps: NextStep[]; lowestBalance: number }) {
  if (!steps.length) {
    return (
      <Card className="flex items-center gap-3 border-success/20 bg-success/5 p-4">
        <CheckCircle2 size={20} className="shrink-0 text-success" aria-hidden />
        <div>
          <p className="text-sm font-semibold">Nothing needs attention right now</p>
          <p className="mt-0.5 text-xs text-gray-500">No overdue items, near-term dues, or past paydays need an update.</p>
        </div>
      </Card>
    )
  }

  return (
    <section aria-labelledby="plan-next-steps" className="space-y-2">
      <div className="flex items-end justify-between px-1">
        <div>
          <h3 id="plan-next-steps" className="text-base font-bold">Needs your attention</h3>
          <p className="text-xs text-gray-500">Start with the most time-sensitive items.</p>
        </div>
        <span className="text-xs text-gray-500">{steps.length} {steps.length === 1 ? 'step' : 'steps'}</span>
      </div>
      <Card className="divide-y divide-border overflow-hidden p-0">
        {steps.map((step, index) => {
          const Icon = step.kind === 'urgent' ? AlertCircle : step.id === 'upcoming' ? CalendarClock : step.id === 'income' ? Wallet : CircleAlert
          const tone = step.kind === 'urgent' ? 'text-danger bg-danger/10' : step.kind === 'attention' ? 'text-warning bg-warning/10' : 'text-primary bg-primary/10'
          return (
            <Link key={step.id} href={step.href} className="native-press flex min-h-[68px] items-center gap-3 px-3.5 py-3 transition-colors hover:bg-surface-offset sm:px-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${tone}`}><Icon size={18} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{index + 1}. {step.title}</span>
                <span className="mt-0.5 block truncate text-xs text-gray-500">{step.detail}</span>
              </span>
              <ArrowRight size={17} className="shrink-0 text-gray-400" aria-hidden />
            </Link>
          )
        })}
        {lowestBalance !== Number.POSITIVE_INFINITY && <p className="px-4 py-2 text-[11px] text-gray-500">Lowest projected balance this month: <strong className="text-gray-700">{formatCurrency(lowestBalance)}</strong></p>}
      </Card>
    </section>
  )
}
