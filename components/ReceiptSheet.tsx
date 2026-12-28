'use client'
import { useEffect, useState } from 'react'
import { Undo2 } from 'lucide-react'
import { Button, DatePicker, Input, Select, Sheet } from '@/components/ui'
import { api, errorMessage } from '@/lib/client-api'
import { formatCurrency } from '@/lib/currency'

export type CoverInfo = { by: string; mode: 'EXCLUDE' | 'UNTIL_RECEIVED'; share: number; received: number; outstanding: number; receipts: { id: string; amount: number; receivedDate: string }[] }
export type ReceiptTarget = { key: string; name: string; dueDate: string; cover: CoverInfo }
const NO_ACCOUNT = 'NONE'
const dateText = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** Records or undoes money received from the person who covers one payment. */
export function ReceiptSheet({ target, accounts, onClose, onChanged }: { target: ReceiptTarget | null; accounts: { id: string; name: string }[]; onClose: () => void; onChanged: () => Promise<void> | void }) {
  const [amount, setAmount] = useState('')
  const [receivedDate, setReceivedDate] = useState('')
  const [accountId, setAccountId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!target) return
    setAmount(String(target.cover.outstanding)); setReceivedDate(new Date().toLocaleDateString('en-CA')); setAccountId(''); setError('')
  }, [target])

  async function run(method: 'POST' | 'DELETE', body: Record<string, unknown>) {
    setBusy(true); setError('')
    try { await api('/api/reimbursements', { method, body }); onClose(); await onChanged() } catch (cause) { setError(errorMessage(cause, 'Unable to update money received')) } finally { setBusy(false) }
  }

  return <Sheet open={Boolean(target)} onClose={onClose} title={target ? `Money from ${target.cover.by}` : 'Money received'}>{target && <div className="space-y-4 pb-4">
    <div className="rounded-xl bg-surface-offset p-3"><p className="font-semibold">{target.name}</p><p className="mt-1 text-sm text-gray-500">Due {dateText(target.dueDate)} · their share {formatCurrency(target.cover.share)}</p></div>
    {target.cover.receipts.length > 0 && <ul aria-label="Money received" className="divide-y divide-border rounded-xl border border-border px-3">{target.cover.receipts.map(receipt => <li key={receipt.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span><span className="block font-semibold tabular-nums">{formatCurrency(receipt.amount)}</span><span className="block text-xs text-gray-500">Received {dateText(receipt.receivedDate)}</span></span>
      <Button type="button" size="sm" variant="outline" className="gap-1" disabled={busy} aria-label={`Undo ${formatCurrency(receipt.amount)} received`} onClick={() => run('DELETE', { id: receipt.id })}><Undo2 size={13} aria-hidden /> Undo</Button>
    </li>)}</ul>}
    {target.cover.outstanding > 0 && <form className="space-y-4" onSubmit={event => { event.preventDefault(); run('POST', { key: target.key, amount: Number(amount), receivedDate, accountId: accountId === NO_ACCOUNT ? null : accountId }) }}>
      <Input label="Amount received" type="number" inputMode="decimal" min="0.01" step="0.01" max={target.cover.outstanding} value={amount} onChange={event => setAmount(event.target.value)} required />
      <DatePicker label="Date received" value={receivedDate} onChange={event => setReceivedDate(event.target.value)} required />
      <Select label="Received into" value={accountId} onChange={event => setAccountId(event.target.value)} required>
        <option value="">Select account</option>
        {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
        <option value={NO_ACCOUNT}>Already in my balance</option>
      </Select>
      <Button type="submit" loading={busy}>Save money received</Button>
    </form>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
  </div>}</Sheet>
}
