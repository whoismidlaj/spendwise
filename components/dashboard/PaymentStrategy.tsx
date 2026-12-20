'use client'

import { useEffect, useState } from 'react'
import { Check, ShieldAlert } from 'lucide-react'
import { Button, Card, Input, Select } from '@/components/ui'
import { api } from '@/lib/client-api'
import { formatCurrency } from '@/lib/currency'

export type PaymentPlanningMode = 'MINIMUMS_ONLY' | 'FULL_CARD_DUES' | 'PRIORITY_PAYOFF'
type Summary = { paymentPlanningMode: PaymentPlanningMode; monthlyExtraDebtBudget: number; extraDebtRequested: number; extraDebtAllocated: number; priorityAllocations: { name: string; amount: number; priority: string; interestRate: number }[]; minimumDueMissing: string[] }

export function PaymentStrategy({ summary, onSaved }: { summary: Summary; onSaved: () => void }) {
  const [mode, setMode] = useState<PaymentPlanningMode>(summary.paymentPlanningMode)
  const [budget, setBudget] = useState(String(summary.monthlyExtraDebtBudget ?? 0))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setMode(summary.paymentPlanningMode); setBudget(String(summary.monthlyExtraDebtBudget ?? 0)) }, [summary.paymentPlanningMode, summary.monthlyExtraDebtBudget])
  async function save() {
    const amount = Number(budget)
    if (!Number.isFinite(amount) || amount < 0) { setError('Enter an extra amount of zero or more.'); return }
    setSaving(true); setError(''); setSaved(false)
    try { await api('/api/settings', { method: 'PATCH', body: { paymentPlanningMode: mode, monthlyExtraDebtBudget: amount } }); setSaved(true); onSaved() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save your plan settings.') }
    finally { setSaving(false) }
  }
  const dirty = mode !== summary.paymentPlanningMode || Number(budget) !== summary.monthlyExtraDebtBudget
  return <Card className="p-4 sm:p-5">
    <div className="mb-3"><h3 className="font-bold tracking-tight">How should we plan card payments?</h3><p className="mt-1 text-sm text-gray-500">This changes your forecast only. It does not pay or edit any account.</p></div>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <Select label="Payment plan" value={mode} onChange={event => { setMode(event.target.value as PaymentPlanningMode); setSaved(false) }}>
        <option value="MINIMUMS_ONLY">Bare minimum due</option>
        <option value="FULL_CARD_DUES">Full card statement dues</option>
        <option value="PRIORITY_PAYOFF">Minimums + priority payoff</option>
      </Select>
      <Button onClick={save} loading={saving} disabled={!dirty} className="sm:min-w-28">Save plan</Button>
    </div>
    {mode === 'PRIORITY_PAYOFF' && <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,240px)_1fr] sm:items-end">
      <Input label="Extra debt budget this month" type="number" min="0" step="0.01" value={budget} onChange={event => { setBudget(event.target.value); setSaved(false) }} />
      <p className="pb-2 text-xs text-gray-500">After required payments and card minimums, allocate this amount by priority, then interest rate.</p>
    </div>}
    {mode === 'MINIMUMS_ONLY' && <p className="mt-2 text-xs text-gray-500">Loans and bills stay at their required scheduled amounts. Cards use the minimum due saved for each current statement.</p>}
    {mode === 'FULL_CARD_DUES' && <p className="mt-2 text-xs text-gray-500">Loans and bills stay at their required amounts. Cards reserve the full statement amount.</p>}
    {summary.minimumDueMissing.length > 0 && <div className="mt-3 flex gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm"><ShieldAlert size={17} className="mt-0.5 shrink-0 text-warning" aria-hidden /><p><span className="font-semibold">Minimum due needed:</span> {summary.minimumDueMissing.join(', ')}. Add a current bill and minimum due in Cards so the bare minimum forecast can use it. Until then, the forecast reserves the full estimated due.</p></div>}
    {mode === 'PRIORITY_PAYOFF' && summary.priorityAllocations.length > 0 && <div className="mt-3 rounded-xl bg-surface-offset p-3"><p className="text-xs font-semibold">Extra payoff allocated · {formatCurrency(summary.extraDebtAllocated)} of {formatCurrency(summary.extraDebtRequested)}</p><ul className="mt-2 space-y-1 text-xs text-gray-600">{summary.priorityAllocations.map((item, index) => <li key={`${item.name}-${index}`} className="flex justify-between gap-3"><span className="truncate">{item.name} · {item.priority.toLowerCase()} priority</span><span className="shrink-0 font-semibold tabular-nums">{formatCurrency(item.amount)}</span></li>)}</ul></div>}
    {saved && <p role="status" className="mt-2 flex items-center gap-1 text-xs font-medium text-success"><Check size={14} aria-hidden />Plan saved</p>}
    {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
  </Card>
}
