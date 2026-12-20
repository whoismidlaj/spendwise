'use client'
import { useCallback, useEffect, useState } from 'react'
import { Landmark, Plus } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, InlineError, LoadingState, Sheet, SlidingTabs, SummaryCard } from '@/components/ui'
import { api, errorMessage } from '@/lib/client-api'
import { formatCurrency } from '@/lib/currency'
import { LoanDetail } from './loans/LoanDetail'
import { LoanForm } from './loans/LoanForm'
import { LoanCard } from './loans/LoanCard'
import { type Debt, type Account } from './loans/types'
import { summarizeLoan } from '@/lib/loan-summary'

export function LoansPanel() {
  const [debts, setDebts] = useState<Debt[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [filter, setFilter] = useState<'active' | 'completed'>('active')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState<{ edit?: Debt } | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Debt | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [list, accountList] = await Promise.all([api<Debt[]>('/api/debts'), api<Account[]>('/api/accounts')])
      setDebts(list.filter(item => item.direction === 'BORROWED')); setAccounts(accountList); setError('')
    } catch (cause) { setError(errorMessage(cause, 'Unable to load loans')) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  async function remove() {
    if (!deleting) return
    setBusy(true)
    try { await api(`/api/debts/${deleting.id}`, { method: 'DELETE' }); setDeleting(null); await load() } catch (cause) { setError(errorMessage(cause, 'Unable to delete')); setDeleting(null) } finally { setBusy(false) }
  }

  const isActive = (debt: Debt) => debt.isActive && Number(debt.remaining) > 0
  const active = debts.filter(isActive)
  const visible = debts.filter(debt => isActive(debt) === (filter === 'active'))
  const owed = active.reduce((sum, debt) => sum + Number(debt.remaining), 0)
  const monthly = active.filter(debt => debt.isRecurring).reduce((sum, debt) => sum + Number(debt.paymentAmount || 0), 0)
  const forecast = active.reduce((total, debt) => {
    const summary = summarizeLoan(debt)
    return { payable: total.payable + summary.futurePayable, interest: total.interest + summary.futureInterest }
  }, { payable: 0, interest: 0 })
  const detail = debts.find(debt => debt.id === detailId) ?? null

  return (
    <div className="space-y-3">
      <SummaryCard label="Debt left · principal" value={formatCurrency(owed)} detail={`${active.length} active · ${formatCurrency(monthly)} monthly EMIs · ${formatCurrency(forecast.payable)} scheduled repayments${forecast.interest > 0 ? `, including ${formatCurrency(forecast.interest)} interest` : ''}`} />
      <Button onClick={() => setSheet({})} className="w-full gap-2"><Plus size={16} aria-hidden /> Add loan or debt</Button>
      <SlidingTabs label="Filter loans" active={filter} onChange={id => setFilter(id as typeof filter)} items={[
        { id: 'active', label: 'Active' },
        { id: 'completed', label: 'Completed' },
      ]} />
      <InlineError message={error} />
      {loading ? <LoadingState label="Loading loans…" /> : visible.length === 0 ? <EmptyState icon={<Landmark />} title={filter === 'active' ? 'No active loans or debts' : 'No completed loans yet'} description={filter === 'active' ? 'Add a loan to track its schedule, principal and interest.' : 'Fully repaid loans keep their history here.'} /> : (
        <div className="space-y-3">{visible.map(debt => <LoanCard
          key={debt.id}
          debt={debt}
          onEdit={() => setSheet({ edit: debt })}
          onDelete={() => setDeleting(debt)}
          onDetails={() => setDetailId(debt.id)}
        />)}</div>
      )}
      <Sheet open={Boolean(sheet)} onClose={() => setSheet(null)} title={sheet?.edit ? 'Edit loan or debt' : 'Add loan or debt'}>{sheet && <LoanForm initial={sheet.edit} onSuccess={() => { setSheet(null); load() }} />}</Sheet>
      {detail && <LoanDetail debt={detail} accounts={accounts} onClose={() => setDetailId(null)} onChanged={load} />}
      <ConfirmDialog open={Boolean(deleting)} title="Delete loan or debt" destructive confirmLabel="Delete" loading={busy} message={`Delete ${deleting?.name ?? 'this record'} and its payment history? This cannot be undone; download a backup first if unsure.`} onConfirm={remove} onCancel={() => setDeleting(null)} />
    </div>
  )
}
