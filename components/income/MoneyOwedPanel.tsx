'use client'

import { useCallback, useEffect, useState } from 'react'
import { Edit2, HandCoins, Plus, Trash2, Undo2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, DatePicker, Input, Select, Sheet, SlidingTabs } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { CoveredPaymentsPanel } from './CoveredPaymentsPanel'

type Account = { id: string; name: string }
type Repayment = { id: string; amount: number; paidDate: string }
type Owed = { id: string; name: string; direction: string; amount: number; remaining: number; deadline?: string | null; isActive: boolean; payments: Repayment[] }
type OwedForm = { name: string; amount: string; deadline: string }
const emptyForm: OwedForm = { name: '', amount: '', deadline: '' }
const dateKey = () => {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

export function MoneyOwedPanel({ accounts }: { accounts: Account[] }) {
  const [records, setRecords] = useState<Owed[]>([])
  const [filter, setFilter] = useState<'active' | 'completed'>('active')
  const [editing, setEditing] = useState<Owed | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<OwedForm>(emptyForm)
  const [receiving, setReceiving] = useState<Owed | null>(null)
  const [receiptAmount, setReceiptAmount] = useState('')
  const [receiptDate, setReceiptDate] = useState(dateKey())
  const [accountId, setAccountId] = useState('')
  const [history, setHistory] = useState<Owed | null>(null)
  const [undoing, setUndoing] = useState<{ record: Owed; payment: Repayment } | null>(null)
  const [deleting, setDeleting] = useState<Owed | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/debts')
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to load money owed')
      setRecords((await response.json() as Owed[]).filter(item => item.direction === 'LENT'))
      setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load money owed') }
  }, [])
  useEffect(() => { void load() }, [load])

  function openForm(record: Owed | null) {
    setError('')
    setEditing(record)
    setForm(record ? { name: record.name, amount: String(record.amount), deadline: record.deadline?.slice(0, 10) ?? '' } : emptyForm)
    setFormOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const response = await fetch(editing ? `/api/debts/${editing.id}` : '/api/debts', {
        method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing
          ? { name: form.name, amount: Number(form.amount), deadline: form.deadline || null }
          : { name: form.name, direction: 'LENT', type: 'PERSONAL', amount: Number(form.amount), isRecurring: false, deadline: form.deadline || null, interestRate: 0, priority: 'MEDIUM' }),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to save money owed')
      setFormOpen(false); setEditing(null); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save money owed') } finally { setBusy(false) }
  }

  async function receive(event: React.FormEvent) {
    event.preventDefault()
    if (!receiving) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/debts/${receiving.id}/pay`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: Number(receiptAmount), paidDate: receiptDate, accountId: accountId || undefined }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to record repayment')
      setReceiving(null); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to record repayment') } finally { setBusy(false) }
  }

  async function undo() {
    if (!undoing) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/debts/${undoing.record.id}/pay`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: undoing.payment.id }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to undo repayment')
      setUndoing(null); setHistory(null); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to undo repayment') } finally { setBusy(false) }
  }

  async function remove() {
    if (!deleting) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/debts/${deleting.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to delete record')
      setDeleting(null); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete record') } finally { setBusy(false) }
  }

  const visible = records.filter(item => (item.isActive && item.remaining > 0) === (filter === 'active'))
  return <section className="space-y-2.5">
    <div className="flex items-end justify-between px-1"><div><h2 className="text-sm font-semibold">Money owed to me</h2><p className="text-xs text-gray-500">Track repayments as incoming money</p></div><Button size="sm" variant="outline" onClick={() => openForm(null)} className="gap-1"><Plus size={14} aria-hidden /> Add</Button></div>
    <CoveredPaymentsPanel accounts={accounts} />
    <SlidingTabs label="Money owed status" active={filter} onChange={id => setFilter(id as typeof filter)} items={[{ id: 'active', label: 'Owed' }, { id: 'completed', label: 'Received' }]} />
    {error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
    {visible.length ? <div className="space-y-2">{visible.map(item => <Card key={item.id} className="p-3.5">
      <div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><HandCoins size={17} aria-hidden /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-[11px] text-gray-500">{item.deadline ? `Due ${new Date(item.deadline).toLocaleDateString('en-IN')}` : 'No due date'}</p></div><div className="text-right"><p className="text-sm font-bold tabular-nums">{formatCurrency(item.remaining)}</p><p className="text-[10px] text-gray-500">{filter === 'active' ? 'still owed' : 'fully received'}</p></div></div>
      <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-border pt-3">
        {item.payments.length > 0 && <Button size="sm" variant="outline" onClick={() => { setError(''); setHistory(item) }}>History ({item.payments.length})</Button>}
        <Button size="sm" variant="outline" onClick={() => openForm(item)} aria-label={`Edit ${item.name}`}><Edit2 size={14} aria-hidden /></Button>
        {item.payments.length === 0 && <Button size="sm" variant="outline" onClick={() => { setError(''); setDeleting(item) }} aria-label={`Delete ${item.name}`} className="text-danger"><Trash2 size={14} aria-hidden /></Button>}
        {filter === 'active' && <Button size="sm" onClick={() => { setError(''); setReceiving(item); setReceiptAmount(String(item.remaining)); setReceiptDate(dateKey()); setAccountId('') }}>Record received</Button>}
      </div>
    </Card>)}</div> : <Card className="p-4 text-center text-sm text-gray-500">{filter === 'active' ? 'No other money owed to you.' : 'No fully received records yet.'}</Card>}

    <Sheet open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit money owed to me' : 'Add money owed to me'}>
      <form onSubmit={save} className="space-y-4 pb-4"><Input label="Person or reason" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} required /><Input label="Total amount owed" type="number" min="0.01" step="0.01" value={form.amount} onChange={event => setForm(current => ({ ...current, amount: event.target.value }))} required />{editing?.payments.length ? <p className="text-xs text-gray-500">Recorded repayments stay in the history. The amount still owed updates from this total.</p> : null}<DatePicker label="Expected by (optional)" value={form.deadline} onChange={event => setForm(current => ({ ...current, deadline: event.target.value }))} />{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Add money owed'}</Button></form>
    </Sheet>
    <Sheet open={Boolean(receiving)} onClose={() => setReceiving(null)} title="Record money received">
      {receiving && <form onSubmit={receive} className="space-y-4 pb-4"><p className="rounded-xl bg-surface-offset p-3 text-sm">{receiving.name} · {formatCurrency(receiving.remaining)} remaining</p><Input label="Amount received" type="number" min="0.01" max={receiving.remaining} step="0.01" value={receiptAmount} onChange={event => setReceiptAmount(event.target.value)} required /><DatePicker label="Date received" value={receiptDate} onChange={event => setReceiptDate(event.target.value)} required /><Select label="Deposit into account" value={accountId} onChange={event => setAccountId(event.target.value)}><option value="">Already in balance / no account change</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button type="submit" loading={busy}>Record received</Button></form>}
    </Sheet>
    <Sheet open={Boolean(history)} onClose={() => setHistory(null)} title={history ? `${history.name} · repayment history` : 'Repayment history'}>
      {history && <div className="space-y-2 pb-4">{history.payments.map(payment => <Card key={payment.id} className="flex items-center justify-between gap-2 p-3"><div><p className="text-sm font-semibold tabular-nums">{formatCurrency(payment.amount)}</p><p className="text-xs text-gray-500">{new Date(payment.paidDate).toLocaleDateString('en-IN')}</p></div><Button size="sm" variant="outline" onClick={() => { setError(''); setUndoing({ record: history, payment }) }} aria-label={`Undo receipt of ${formatCurrency(payment.amount)}`}><Undo2 size={14} aria-hidden /> Undo</Button></Card>)}{error && <p role="alert" className="text-sm text-danger">{error}</p>}</div>}
    </Sheet>
    <ConfirmDialog open={Boolean(undoing)} title="Undo received money?" confirmLabel="Undo receipt" loading={busy} error={error} message="The amount owed will increase again. Any account balance added by this receipt will be reversed." onConfirm={undo} onCancel={() => setUndoing(null)} />
    <ConfirmDialog open={Boolean(deleting)} title="Delete money owed?" confirmLabel="Delete" destructive loading={busy} error={error} message={`Delete ${deleting?.name ?? 'this record'}? This cannot be undone.`} onConfirm={remove} onCancel={() => setDeleting(null)} />
  </section>
}
