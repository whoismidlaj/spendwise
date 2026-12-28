'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronRight, Wallet } from 'lucide-react'
import { Button, Card, Sheet, SlidingTabs } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'

type Summary = { bankBalance: number; openingBalance: number; expectedIncome: number; requiredPayments: number; optionalPayments: number; plannedSavings: number; cashBuffer: number; safeToSpend: number; lowestProjectedBalance: number; heldForOthers: number; expectedFromOthers: number }

export function DashboardHero({ period, updating, onPeriodChange, summary, required, overdueCount, paymentCount }: {
  period: 'month' | 'next'
  updating: boolean
  onPeriodChange: (period: 'month' | 'next') => void
  summary: Summary
  required: number
  overdueCount: number
  paymentCount: number
}) {
  const [showBreakdown, setShowBreakdown] = useState(false)
  const timingGap = summary.lowestProjectedBalance < summary.cashBuffer
  const balanceLabel = summary.safeToSpend < 0 ? 'Monthly shortfall' : timingGap ? 'Monthly plan remainder' : 'Safe to spend'
  const figures = [
    ['Starting balance', summary.openingBalance],
    ['Expected income', summary.expectedIncome],
    ['Required payments', -required],
    ['Planned savings', -summary.plannedSavings],
    ['Safety buffer', -summary.cashBuffer],
    ...(summary.heldForOthers ? [['Received for later payments', -summary.heldForOthers] as const] : []),
  ] as const
  return <section className="grid gap-4 lg:grid-cols-[1.35fr_.85fr]">
    <Card className="relative overflow-hidden border-0 bg-[linear-gradient(130deg,#123633,#105c55)] p-5 text-white shadow-[0_20px_52px_rgba(16,45,43,.16)] sm:p-7 dark:bg-[linear-gradient(130deg,#17302e,#174944)]">
      <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-teal-300/15 blur-3xl" />
      <div className="relative flex items-center justify-between gap-2">
        <SlidingTabs label="Plan month" active={period} onChange={id => onPeriodChange(id as 'month' | 'next')} tone="inverse" className="w-fit min-w-[190px]" items={[{ id: 'month', label: 'This month' }, { id: 'next', label: 'Next month' }]} />
        <span role="status" aria-live="polite" className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-teal-100">{updating ? 'Updating…' : 'Live plan'}</span>
      </div>
      <div className="relative mt-8"><p className="text-sm text-white/70">{balanceLabel}</p><p className="mt-1 text-4xl font-semibold tracking-[-.045em] tabular-nums sm:text-5xl">{formatCurrency(summary.safeToSpend)}</p><p className="mt-3 max-w-md text-xs leading-5 text-white/70">{timingGap && summary.safeToSpend >= 0 ? 'Your balance may dip below its safety buffer before the month ends. Check payment and income dates before spending.' : 'After required payments, your monthly savings plan, and your safety buffer.'}</p><Button type="button" variant="ghost" className="mt-2 min-h-9 px-0 text-xs text-white/85 hover:bg-white/10 hover:text-white" onClick={() => setShowBreakdown(true)}>See calculation</Button></div>
      <div className="relative mt-4 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-white/15 pt-5 sm:grid-cols-4">{[['Available', summary.bankBalance, Wallet], ['Income', summary.expectedIncome, ArrowDownLeft], ['Required', required, ArrowUpRight], ['Savings plan', summary.plannedSavings, CalendarDays]].map(([label, value, Icon]: any) => <div key={label} className="min-w-0"><div className="flex items-center gap-1.5 text-[11px] text-white/70"><Icon size={13}/>{label}</div><p className="mt-1 truncate text-sm font-semibold tabular-nums sm:text-base">{formatCurrency(value)}</p></div>)}</div>
    </Card>
    <Card className="flex flex-col justify-between bg-surface-card p-5 sm:p-6"><div><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-light text-primary"><CalendarDays size={19}/></div><p className="mt-5 text-sm font-semibold">Your month at a glance</p><p className="mt-1 text-xs leading-5 text-gray-600">{overdueCount ? `${overdueCount} payment${overdueCount === 1 ? '' : 's'} need attention.` : 'Your tracked commitments are looking clear.'} {paymentCount} total due this month.</p></div><Link href="/payments" className="native-press mt-6 inline-flex min-h-11 items-center justify-between rounded-xl border border-border bg-surface-offset px-4 text-sm font-semibold transition-colors hover:bg-primary-light">Open checklist <ChevronRight size={17}/></Link></Card>
    <Sheet open={showBreakdown} onClose={() => setShowBreakdown(false)} title="Your safe-to-spend plan">
      <div className="space-y-4 pb-3">
        <p className="text-sm text-gray-600">This estimate subtracts required payments, planned savings, and your safety buffer from the month's available money.{timingGap ? ' The dated forecast also shows a balance gap, so review payment and income timing before spending.' : ''}</p>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-surface-card px-4">
          {figures.map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 py-3 text-sm"><dt className="text-gray-600">{label}</dt><dd className={`font-semibold tabular-nums ${value < 0 ? 'text-gray-700' : ''}`}>{value < 0 ? '−' : '+'}{formatCurrency(Math.abs(value))}</dd></div>)}
          <div className="flex items-center justify-between gap-3 py-3 text-sm"><dt className="font-semibold">{balanceLabel}</dt><dd className="text-base font-bold tabular-nums">{formatCurrency(summary.safeToSpend)}</dd></div>
        </dl>
        <p className="text-xs leading-5 text-gray-500">Savings are reserved in this plan but are not moved automatically. Optional commitments totaling {formatCurrency(summary.optionalPayments)} are not deducted here. Everyday spending is reflected when you update your account balance.</p>
        {summary.expectedFromOthers > 0 && <p className="text-xs leading-5 text-gray-500">{formatCurrency(summary.expectedFromOthers)} that other people still owe you for loans and bills is not included.</p>}
        <p className="text-xs text-gray-500">Lowest projected balance after dated income and required payments: <strong className="text-gray-700">{formatCurrency(summary.lowestProjectedBalance)}</strong></p>
      </div>
    </Sheet>
  </section>
}
