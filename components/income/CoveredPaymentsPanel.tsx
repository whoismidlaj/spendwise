'use client'
import { useCallback, useEffect, useState } from 'react'
import { ReceiptSheet, type ReceiptTarget } from '@/components/ReceiptSheet'
import { Button, Card, InlineError } from '@/components/ui'
import { api, errorMessage } from '@/lib/client-api'
import { formatCurrency } from '@/lib/currency'

type Row = ReceiptTarget & { status: 'OVERDUE' | 'UPCOMING' | 'PAID' }
type Source = { sourceId: string; name: string; by: string; owedNow: number; lateCount: number; stillToCome: number | null; items: Row[] }
const dateText = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** Loans and bills in the user's name that someone else pays back, derived from Accounts. */
export function CoveredPaymentsPanel({ accounts }: { accounts: { id: string; name: string }[] }) {
  const [sources, setSources] = useState<Source[]>([])
  const [target, setTarget] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try { setSources(await api<Source[]>('/api/reimbursements')); setError('') } catch (cause) { setError(errorMessage(cause, 'Unable to load payments covered by others')) }
  }, [])
  useEffect(() => { void load() }, [load])

  if (!sources.length) return <InlineError message={error} />
  return <div className="space-y-2">
    <h3 className="px-1 text-xs font-semibold text-gray-500">Loans and bills others pay back</h3>
    <InlineError message={error} />
    {sources.map(source => <Card key={source.sourceId} className="p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate text-sm font-semibold">{source.by}</p><p className="truncate text-[11px] text-gray-500">{source.name}{source.stillToCome ? ` · ${formatCurrency(source.stillToCome)} still to come` : ''}</p></div>
        <div className="shrink-0 text-right"><p className="text-sm font-bold tabular-nums">{formatCurrency(source.owedNow)}</p><p className={`text-[10px] ${source.lateCount ? 'text-danger' : 'text-gray-500'}`}>{source.lateCount ? `owed now · ${source.lateCount} late` : 'owed now'}</p></div>
      </div>
      <ul aria-label={`${source.name} payments`} className="mt-3 divide-y divide-border border-t border-border">{source.items.map(item => <li key={item.key} className="flex items-center justify-between gap-3 py-2.5 text-xs">
        <span className="min-w-0"><span className="block font-medium">{dateText(item.dueDate)} · {formatCurrency(item.cover.share)}</span><span className="block text-gray-500">{item.cover.outstanding === 0 ? 'Received' : item.cover.received > 0 ? `${formatCurrency(item.cover.outstanding)} left to receive` : item.status === 'PAID' ? 'You paid the lender' : 'Not received yet'}</span></span>
        <Button size="sm" variant={item.cover.outstanding > 0 ? 'primary' : 'outline'} onClick={() => setTarget(item)} aria-label={`${item.cover.outstanding > 0 ? 'Record money received' : 'View money received'} for ${item.name}, ${dateText(item.dueDate)}`}>{item.cover.outstanding > 0 ? 'Record received' : 'View'}</Button>
      </li>)}</ul>
    </Card>)}
    <ReceiptSheet target={target} accounts={accounts} onClose={() => setTarget(null)} onChanged={load} />
  </div>
}
