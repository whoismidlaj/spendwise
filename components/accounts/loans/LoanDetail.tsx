'use client'
import { useMemo, useState } from 'react'
import { CheckCircle2, Undo2 } from 'lucide-react'
import { Badge, Button, Card, ConfirmDialog, DatePicker, FormSection, InlineError, Input, Select, Sheet } from '@/components/ui'
import { api, errorMessage } from '@/lib/client-api'
import { formatCurrency } from '@/lib/currency'
import { resolveLoanSchedule, paymentsByInstallment } from '@/lib/loan-schedule'
import { summarizeLoan } from '@/lib/loan-summary'
import type { Account } from '../BankAccountsPanel'
import { shortDate, today, type Debt, type DebtPayment } from './types'
import { typeLabels } from './types'

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <div className="min-w-0"><dt className="text-[10px] text-gray-500">{label}</dt><dd className={`truncate text-sm font-bold tabular-nums ${tone ?? ''}`}>{value}</dd></div>
}

export function LoanDetail({ debt, accounts, onClose, onChanged }: { debt: Debt; accounts: Account[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const summary = useMemo(() => summarizeLoan(debt), [debt])
  const schedule = useMemo(() => resolveLoanSchedule({ ...debt, startDate: debt.startDate ? new Date(debt.startDate) : null }), [debt])
  const matched = useMemo(() => paymentsByInstallment(schedule, debt.payments.map(item => ({ ...item, paidDate: new Date(item.paidDate) }))), [schedule, debt.payments])
  const [paying, setPaying] = useState<{ number?: number; amount: number } | null>(null)
  const [undoing, setUndoing] = useState<DebtPayment | null>(null)
  const [accountId, setAccountId] = useState('')
  const [paidDate, setPaidDate] = useState(today())
  const [amount, setAmount] = useState('')
  const [through, setThrough] = useState(today())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<unknown>, done?: () => void) {
    setBusy(true); setError('')
    try { await action(); done?.(); await onChanged() } catch (cause) { setError(errorMessage(cause, 'Unable to update loan')) } finally { setBusy(false) }
  }
  const payments = [...debt.payments].sort((a, b) => new Date(b.paidDate).getTime() - new Date(a.paidDate).getTime())

  return (
    <Sheet open onClose={onClose} title={debt.name}>
      <div className="space-y-4 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary/10 text-primary">{typeLabels[debt.type]}</Badge>
          <Badge className={debt.isActive ? 'bg-success/10 text-success' : 'bg-surface-offset text-gray-600'}>{debt.isActive ? 'Active' : 'Completed'}</Badge>
          {summary.scheduleSource !== 'none' && <Badge className="bg-surface-offset text-gray-600">{summary.scheduleSource === 'lender' ? 'Lender schedule' : 'Generated schedule'}</Badge>}
        </div>
        <Card className="p-3"><dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <Stat label="Original principal" value={formatCurrency(summary.originalPrincipal)} />
          <Stat label="Principal outstanding" value={formatCurrency(summary.principalOutstanding)} tone="text-danger" />
          <Stat label="Total paid" value={formatCurrency(summary.totalPaid)} tone="text-success" />
          <Stat label="Principal paid" value={formatCurrency(summary.principalPaid)} />
          <Stat label="Interest paid" value={formatCurrency(summary.interestPaid)} />
          <Stat label="Future principal" value={formatCurrency(summary.futurePrincipal)} />
          <Stat label="Future interest" value={formatCurrency(summary.futureInterest)} />
          <Stat label="Future payable" value={formatCurrency(summary.futurePayable)} tone="text-danger" />
        </dl></Card>
        {debt.totalRepaymentAmount != null && <p className="text-xs text-gray-500">Lender's official totals: {formatCurrency(debt.totalRepaymentAmount)} repayment, {formatCurrency(debt.totalInterestAmount ?? 0)} interest.</p>}
        <InlineError message={error} />

        {schedule.length > 0 ? <>
          {debt.isActive && <FormSection title="Bring up to date" description="Mark every unpaid installment due up to a date as paid, without changing any account balance.">
            <div className="flex items-end gap-2"><div className="flex-1"><DatePicker label="Paid through" value={through} onChange={event => setThrough(event.target.value)} required /></div><Button variant="outline" loading={busy} onClick={() => run(() => api(`/api/debts/${debt.id}/catch-up`, { method: 'POST', body: { through } }))}>Mark paid</Button></div>
          </FormSection>}
          <p className="px-1 text-sm font-semibold">Installments · {summary.paidInstallments} of {summary.totalInstallments} paid</p>
          <Card className="overflow-hidden"><ul className="divide-y divide-border">
            {schedule.map(item => {
              const payment = matched.get(item.number) as (DebtPayment & { paidDate: Date }) | undefined
              return <li key={item.number} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 p-3 text-xs">
                <span className="font-bold text-primary">{item.number}</span>
                <div className="min-w-0"><p className="font-semibold">{shortDate(item.dueDate)}</p><p className="truncate text-[10px] text-gray-500">Principal {formatCurrency(item.principal)} · Interest {formatCurrency(item.interest)}</p></div>
                <div className="shrink-0 text-right"><p className="font-bold tabular-nums">{formatCurrency(item.amount)}</p>
                  {payment ? <><p className="text-[10px] text-success">Paid {formatCurrency(payment.amount)}</p><Button size="sm" variant="outline" aria-label={`Undo installment ${item.number}`} className="mt-1 min-h-11 px-2 text-[10px]" onClick={() => setUndoing(debt.payments.find(entry => entry.id === payment.id)!)}><Undo2 size={11} aria-hidden /> Undo</Button></>
                    : debt.isActive ? <Button size="sm" variant="outline" aria-label={`Mark installment ${item.number} paid`} className="mt-1 min-h-11 px-2 text-[10px]" onClick={() => { setPaying({ number: item.number, amount: item.amount }); setAccountId(''); setPaidDate(today()) }}>Mark paid</Button> : <p className="text-[10px] text-gray-400">Not paid</p>}</div>
              </li>
            })}
          </ul></Card>
        </> : <>
          {debt.isActive && <Button onClick={() => { setPaying({ amount: Math.min(Number(debt.paymentAmount || debt.remaining), Number(debt.remaining)) }); setAmount(String(Math.min(Number(debt.paymentAmount || debt.remaining), Number(debt.remaining)))); setAccountId(''); setPaidDate(today()) }} className="w-full gap-1"><CheckCircle2 size={14} aria-hidden /> Record payment</Button>}
          {payments.length > 0 ? <Card className="overflow-hidden"><ul className="divide-y divide-border">{payments.map(payment => <li key={payment.id} className="flex items-center justify-between gap-2 p-3 text-xs"><span>{new Date(payment.paidDate).toLocaleDateString('en-IN')}</span><span className="font-semibold tabular-nums">{formatCurrency(payment.amount)}</span><Button size="sm" variant="outline" aria-label={`Undo payment of ${formatCurrency(payment.amount)}`} className="min-h-11 px-2 text-[10px]" onClick={() => setUndoing(payment)}><Undo2 size={11} aria-hidden /> Undo</Button></li>)}</ul></Card> : <p className="text-sm text-gray-500">No payments recorded yet.</p>}
        </>}
      </div>

      <Sheet open={Boolean(paying)} onClose={() => setPaying(null)} title={paying?.number ? `Pay installment ${paying.number}` : 'Record payment'}>
        {paying && <form className="space-y-4 pb-4" onSubmit={event => { event.preventDefault(); run(() => api(`/api/debts/${debt.id}/pay`, { method: 'POST', body: { amount: paying.number ? paying.amount : Number(amount), paidDate, accountId: accountId || undefined, ...(paying.number ? { installmentNumber: paying.number } : {}) } }), () => setPaying(null)) }}>
          {paying.number ? <p className="rounded-xl bg-surface-offset p-3 text-sm">Scheduled payment of {formatCurrency(paying.amount)} (principal and interest as per the schedule).</p> : <Input label="Amount paid" type="number" min="0.01" max={debt.remaining} step="0.01" value={amount} onChange={event => setAmount(event.target.value)} required />}
          <DatePicker label="Payment date" value={paidDate} onChange={event => setPaidDate(event.target.value)} required />
          <Select label="Pay from account" value={accountId} onChange={event => setAccountId(event.target.value)}><option value="">No account balance change</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>
          <InlineError message={error} />
          <Button type="submit" loading={busy}>Record payment</Button>
        </form>}
      </Sheet>
      <ConfirmDialog open={Boolean(undoing)} title="Mark as unpaid" loading={busy} error={error} confirmLabel="Mark unpaid" message="The payment is removed, the principal outstanding is restored and any linked account balance is returned." onConfirm={() => undoing && run(() => api(`/api/debts/${debt.id}/pay`, { method: 'DELETE', body: { paymentId: undoing.id } }), () => setUndoing(null))} onCancel={() => setUndoing(null)} />
    </Sheet>
  )
}
