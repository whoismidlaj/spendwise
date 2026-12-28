'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'
import { Card } from '@/components/ui'
import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { DashboardNextSteps, type NextStep } from '@/components/dashboard/DashboardNextSteps'
import { DashboardQuickAccess } from '@/components/dashboard/DashboardQuickAccess'
import { DashboardSetupGuide } from '@/components/dashboard/DashboardSetupGuide'
import { DashboardDebtProgress } from '@/components/dashboard/DashboardDebtProgress'
import { DashboardUpcoming, type PlanItem } from '@/components/dashboard/DashboardUpcoming'
import { PaymentStrategy } from '@/components/dashboard/PaymentStrategy'
import { formatCurrency } from '@/lib/currency'
import type { DebtOverview } from '@/lib/debt-overview'

type Plan = { setup: { hasAccount: boolean; hasMonthlyIncome: boolean }; debtOverview: DebtOverview; unconfirmedIncome?: { name: string; date: string; amount: number }[]; items: PlanItem[]; summary: { bankBalance: number; openingBalance: number; expectedIncome: number; requiredPayments: number; optionalPayments: number; plannedSavings: number; cashBuffer: number; safeToSpend: number; lowestProjectedBalance: number; heldForOthers: number; expectedFromOthers: number; paymentPlanningMode: 'MINIMUMS_ONLY' | 'FULL_CARD_DUES' | 'PRIORITY_PAYOFF'; monthlyExtraDebtBudget: number; extraDebtRequested: number; extraDebtAllocated: number; priorityAllocations: { name: string; amount: number; priority: string; interestRate: number }[]; minimumDueMissing: string[] } }

export default function DashboardPage() {
  const [plan, setPlan] = useState<Plan | null>(null)
  const [period, setPeriod] = useState<'month' | 'next'>('month')
  const [loadedPeriod, setLoadedPeriod] = useState<'month' | 'next'>('month')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setLoading(true)
    fetch(`/api/plan?period=${period}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error((await response.json()).error || 'Unable to load your plan')
        return response.json()
      })
      .then(nextPlan => {
        setPlan(nextPlan)
        setLoadedPeriod(period)
      })
      .catch(cause => {
        if (cause instanceof Error && cause.name !== 'AbortError') setError(cause.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [period, refreshKey])
  if (!plan && error) return <div className="mx-auto max-w-2xl p-5"><Card className="p-5 text-danger">{error}</Card></div>
  if (!plan) return <div className="grid min-h-64 place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>

  const { summary, items } = plan
  const payments = items.filter(item => item.kind === 'PAYMENT')
  const overdue = payments.filter(item => item.status === 'OVERDUE')
  const required = summary.requiredPayments
  const planNeedsAdjustment = summary.safeToSpend < 0 || summary.lowestProjectedBalance < summary.cashBuffer
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const dueSoon = payments.filter(item => {
    if (item.status !== 'EXPECTED') return false
    const dueDate = new Date(`${item.date.slice(0, 10)}T12:00:00`)
    const daysAway = (dueDate.getTime() - today.getTime()) / 86400000
    return daysAway >= 0 && daysAway <= 7
  })
  const notPaidBack = payments.filter(item => item.cover && item.cover.outstanding > 0 && (item.status === 'OVERDUE' || dueSoon.includes(item)))
  const unpaidPeople = Array.from(new Set(notPaidBack.map(item => item.cover!.by)))
  const steps: NextStep[] = [
    ...(overdue.length ? [{ id: 'overdue', title: `Review ${overdue.length} overdue ${overdue.length === 1 ? 'payment' : 'payments'}`, detail: 'Record anything you already paid or decide what needs attention.', href: '/payments?filter=OVERDUE', kind: 'urgent' as const }] : []),
    ...(planNeedsAdjustment ? [{ id: 'shortfall', title: summary.safeToSpend < 0 ? 'Your plan needs more money' : 'Your balance may fall below its safety buffer', detail: summary.safeToSpend < 0 ? `You are ${formatCurrency(Math.abs(summary.safeToSpend))} short after required payments, savings, and your buffer.` : `Projected low: ${formatCurrency(summary.lowestProjectedBalance)}. Review the payment dates and amounts.`, href: '/payments', kind: 'attention' as const }] : []),
    ...(dueSoon.length ? [{ id: 'upcoming', title: `${dueSoon.length} payment${dueSoon.length === 1 ? '' : 's'} due in the next 7 days`, detail: 'Check the amount and account before the due date.', href: '/payments?filter=UPCOMING', kind: 'normal' as const }] : []),
    ...(notPaidBack.length ? [{ id: 'covered', title: `${unpaidPeople.length === 1 ? `${unpaidPeople[0]} hasn\u2019t` : `${unpaidPeople.length} people haven\u2019t`} paid you yet`, detail: `${formatCurrency(notPaidBack.reduce((sum, item) => sum + item.cover!.outstanding, 0))} for ${notPaidBack.map(item => item.name).slice(0, 2).join(', ')}. The lender still expects it from you.`, href: '/payments', kind: 'attention' as const }] : []),
    ...(plan.unconfirmedIncome?.length ? [{ id: 'income', title: `Confirm ${plan.unconfirmedIncome.length} past payday${plan.unconfirmedIncome.length === 1 ? '' : 's'}`, detail: `${plan.unconfirmedIncome.map(item => item.name).slice(0, 2).join(', ')} may already be in your balance.`, href: '/income', kind: 'attention' as const }] : []),
  ]
  const month = loadedPeriod === 'month' ? new Date().toLocaleDateString('en-IN', { month: 'long' }) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString('en-IN', { month: 'long' })

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 pb-8 sm:px-6 sm:py-8">
    <header className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Spendwise overview</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Your money, in focus.</h2><p className="mt-1 text-sm text-gray-500">{month} plan · keep the important things covered.</p></div><div className="flex shrink-0 gap-2"><Link href="/expenses" className="native-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-card px-3 text-xs font-semibold text-gray-900 shadow-sm transition hover:bg-surface-offset"><Plus size={14} aria-hidden /><span className="hidden min-[380px]:inline">Expense</span><span className="min-[380px]:hidden">Add</span></Link><Link href="/payments" className="native-press hidden min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-card px-3 text-xs font-semibold text-gray-900 shadow-sm transition hover:bg-surface-offset sm:inline-flex">Payments <ArrowRight size={14}/></Link></div></header>

    {error && <Card className="p-4 text-danger">{error}</Card>}
    <DashboardHero period={period} updating={loading} onPeriodChange={setPeriod} summary={summary} required={required} overdueCount={overdue.length} paymentCount={payments.length} />
    <PaymentStrategy summary={summary} onSaved={() => setRefreshKey(key => key + 1)} />
    <DashboardSetupGuide setup={plan.setup} />

    <DashboardNextSteps steps={steps} lowestBalance={steps.length ? summary.lowestProjectedBalance : Number.POSITIVE_INFINITY} />
    <DashboardDebtProgress overview={plan.debtOverview} />

    <section className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
      <DashboardUpcoming items={items} />
      <DashboardQuickAccess />
    </section>
    <p className="px-1 text-center text-[11px] text-gray-500">Log everyday spending when it suits you, or keep your plan current by adjusting account balances.</p>
  </main>
}
