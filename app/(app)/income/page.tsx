'use client'

import { useEffect, useState } from 'react'
import { Landmark, Plus, CheckCircle2, Edit2, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, DatePicker, Input, PageContainer, Select, Sheet, SummaryCard } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { incomeDate } from '@/lib/income'
import { SavingsGoalsPanel } from '@/components/income/SavingsGoalsPanel'
import { MoneyOwedPanel } from '@/components/income/MoneyOwedPanel'

type Account = { id: string; name: string }
type Source = { id: string; name: string; type: string; frequency: string; payday?: number | null; paydayRule?: string; pendingPayday?: string | null; grossAmount?: number; expectedInHand: number; defaultDeductions: number; account?: Account; occurrences: { expectedDate: string; actualAmount?: number; status: string }[] }

export default function IncomePage() {
  const [sources, setSources] = useState<Source[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [edit, setEdit] = useState<Source | null>(null)
  const [receive, setReceive] = useState<Source | null>(null)
  const [removing, setRemoving] = useState<Source | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: 'Salary', type: 'SALARY', paydayRule: 'DAY_OF_MONTH', payday: '', grossAmount: '', expectedInHand: '', defaultDeductions: '', accountId: '' })
  const [receivedAmount, setReceivedAmount] = useState('')
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().slice(0, 10))
  const [receiveFor, setReceiveFor] = useState('')
  const [receivedAccountId, setReceivedAccountId] = useState('')
  const [incomeAlreadyInBalance, setIncomeAlreadyInBalance] = useState(false)
  const f = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(current => ({ ...current, [key]: event.target.value }))
  const load = async () => {
    try {
      const [sourceResponse, accountResponse] = await Promise.all([fetch('/api/income-sources'), fetch('/api/accounts')])
      if (!sourceResponse.ok || !accountResponse.ok) throw new Error('Unable to load income')
      setSources(await sourceResponse.json()); setAccounts(await accountResponse.json())
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load income') }
  }
  useEffect(() => { load() }, [])
  const today = new Date()
  const localKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  // This month's payday under the source's rule (a fixed day, or the last working day).
  const expectedDate = (source: Source) => localKey(incomeDate(today.getFullYear(), today.getMonth(), source) ?? today)
  const payLabel = (source: Source) => source.paydayRule === 'LAST_WORKING_DAY' ? 'last working day' : `day ${source.payday}`

  async function addSource(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setError('')
    try {
      const response = await fetch('/api/income-sources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, payday: form.paydayRule === 'DAY_OF_MONTH' ? Number(form.payday) : null, grossAmount: form.grossAmount ? Number(form.grossAmount) : null, expectedInHand: Number(form.expectedInHand), defaultDeductions: Number(form.defaultDeductions || 0), accountId: form.accountId || null }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to save income source')
      setAddOpen(false); setForm({ name: 'Salary', type: 'SALARY', paydayRule: 'DAY_OF_MONTH', payday: '', grossAmount: '', expectedInHand: '', defaultDeductions: '', accountId: '' }); load()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to save income source') } finally { setLoading(false) }
  }
  function editSource(source: Source) {
    setError(''); setEdit(source)
    setForm({ name: source.name, type: source.type, paydayRule: source.paydayRule || 'DAY_OF_MONTH', payday: String(source.payday || ''), grossAmount: source.grossAmount ? String(source.grossAmount) : '', expectedInHand: String(source.expectedInHand), defaultDeductions: String(source.defaultDeductions || ''), accountId: source.account?.id || '' })
  }
  async function saveEdit(event: React.FormEvent) {
    event.preventDefault(); if (!edit) return; setLoading(true); setError('')
    try {
      const response = await fetch(`/api/income-sources/${edit.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, payday: form.paydayRule === 'DAY_OF_MONTH' ? Number(form.payday) : null, grossAmount: form.grossAmount ? Number(form.grossAmount) : null, expectedInHand: Number(form.expectedInHand), defaultDeductions: Number(form.defaultDeductions || 0), accountId: form.accountId || null }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to update income source')
      setEdit(null); load()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to update income source') } finally { setLoading(false) }
  }
  async function removeSource(source: Source) {
    setError('')
    const response = await fetch(`/api/income-sources/${source.id}`, { method: 'DELETE' })
    setRemoving(null)
    if (!response.ok) { setError((await response.json()).error || 'Unable to remove income source'); return }
    load()
  }
  async function receiveIncome(event: React.FormEvent) {
    event.preventDefault(); if (!receive) return; setLoading(true); setError('')
    try {
      const response = await fetch(`/api/income-sources/${receive.id}/receive`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedDate: receiveFor || expectedDate(receive), receivedAt: receivedOn, amount: Number(receivedAmount), accountId: incomeAlreadyInBalance ? undefined : receivedAccountId || undefined, alreadyInBalance: incomeAlreadyInBalance }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to record income')
      setReceive(null); setReceivedAmount(''); load()
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to record income') } finally { setLoading(false) }
  }
  // Resolve a payday that passed without being recorded: already banked, record into an account, or skip it.
  async function settlePending(source: Source) {
    setError('')
    try {
      const expected = source.pendingPayday!.slice(0, 10)
      const response = await fetch(`/api/income-sources/${source.id}/receive`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedDate: expected, skip: true }) })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to update income')
      load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update income') }
  }
  function openReceive(source: Source, pending = false) {
    setError('')
    setReceive(source)
    setReceiveFor(pending ? source.pendingPayday!.slice(0, 10) : '')
    setReceivedAmount(String(source.expectedInHand))
    setReceivedOn(pending ? source.pendingPayday!.slice(0, 10) : new Date().toISOString().slice(0, 10))
    setReceivedAccountId(source.account?.id || '')
    setIncomeAlreadyInBalance(false)
  }
  const totalInHand = sources.reduce((sum, source) => sum + Number(source.expectedInHand), 0)
  return <PageContainer>
    <SummaryCard label="Expected in-hand income each month" value={formatCurrency(totalInHand)} detail="Monthly take-home pay drives the forecast. Gross pay and deductions are kept for reference." />
    <Button id="add-income-source" onClick={() => { setError(''); setAddOpen(true) }} className="w-full gap-2"><Plus size={16} aria-hidden /> Add salary or income</Button>
    <SavingsGoalsPanel />
    <MoneyOwedPanel accounts={accounts} />
    <div className="space-y-3">{sources.map(source => {
      const date = expectedDate(source)
      const received = source.occurrences.some(item => item.expectedDate.slice(0, 10) === date && item.status === 'RECEIVED')
      return <Card key={source.id} className="p-3.5 sm:p-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2.5"><div className="min-w-0"><p className="truncate font-semibold">{source.name}</p><p className="truncate text-[11px] text-gray-500 sm:text-xs">{source.type.toLowerCase()} · {payLabel(source)} · {source.account?.name || 'No account selected'}</p></div><p className="whitespace-nowrap text-sm font-bold text-success min-[390px]:text-base">{formatCurrency(source.expectedInHand)}</p></div>
        {source.pendingPayday && <div className="mt-3 rounded-xl border border-warning/30 bg-warning/10 p-3"><p className="text-sm font-semibold text-warning">Payday was {new Date(source.pendingPayday).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. Did it arrive?</p><p className="mt-1 text-xs text-gray-600">Confirm the actual amount and date. If it is already in your balance, it won’t be added again.</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => openReceive(source, true)}>Review and confirm</Button><Button size="sm" variant="outline" onClick={() => settlePending(source)}>Skip this payday</Button></div></div>}
        {(source.grossAmount || source.defaultDeductions) && <p className="mt-2 truncate text-xs text-gray-500">Gross {formatCurrency(source.grossAmount || source.expectedInHand)} · deductions {formatCurrency(source.defaultDeductions || 0)}</p>}
      <div className="mt-3 flex gap-2 border-t border-border pt-3"><Button id={`receive-income-${source.id}`} size="sm" variant={received ? 'outline' : 'primary'} disabled={received} onClick={() => openReceive(source)} className="min-w-0 flex-1 gap-1 truncate"> <CheckCircle2 size={14} className="shrink-0" /> <span className="truncate">{received ? 'Received this month' : 'Record received'}</span> </Button><Button id={`edit-income-${source.id}`} size="sm" variant="outline" onClick={() => editSource(source)} aria-label={`Edit ${source.name}`} className="shrink-0"><Edit2 size={14} /></Button><Button id={`delete-income-${source.id}`} size="sm" variant="outline" onClick={() => setRemoving(source)} aria-label={`Delete ${source.name}`} className="shrink-0 text-danger"><Trash2 size={14} /></Button></div>
      </Card>
    })}</div>
    {sources.length === 0 && <Card className="p-8 text-center text-gray-500"><Landmark className="mx-auto mb-2" /><p className="font-semibold">Start with your salary</p><p className="mt-1 text-sm">Your in-hand amount and payday make the payment plan useful.</p></Card>}
    {error && !addOpen && !edit && !receive && <p role="alert" className="text-sm text-danger">{error}</p>}
    <ConfirmDialog open={Boolean(removing)} title="Remove income source" destructive confirmLabel="Remove" message={`Remove ${removing?.name ?? 'this source'} from future income planning? Past received income will be kept.`} onConfirm={() => removing && removeSource(removing)} onCancel={() => setRemoving(null)} />
    <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Add expected income"><form onSubmit={addSource} className="space-y-4 pb-4"><Input id="income-name" label="Name" value={form.name} onChange={f('name')} required /><Select id="income-type" label="Income type" value={form.type} onChange={f('type')}><option value="SALARY">Salary</option><option value="FREELANCE">Freelance</option><option value="RENTAL">Rental income</option><option value="INTEREST">Interest</option><option value="OTHER">Other</option></Select><Select id="income-rule" label="Payday" value={form.paydayRule} onChange={f('paydayRule')}><option value="DAY_OF_MONTH">A fixed day of the month</option><option value="LAST_WORKING_DAY">Last working day (Mon–Fri)</option></Select>{form.paydayRule === 'DAY_OF_MONTH' && <Input id="income-payday" label="Day of month" type="number" min="1" max="31" value={form.payday} onChange={f('payday')} required />}<div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2"><Input id="income-gross" label="Gross salary (optional)" type="number" min="0" step="0.01" value={form.grossAmount} onChange={f('grossAmount')} /><Input id="income-deductions" label="Usual deductions" type="number" min="0" step="0.01" value={form.defaultDeductions} onChange={f('defaultDeductions')} /></div><Input id="income-in-hand" label="Expected in-hand amount" type="number" min="0.01" step="0.01" value={form.expectedInHand} onChange={f('expectedInHand')} required /><Select id="income-account" label="Receiving account" value={form.accountId} onChange={f('accountId')}><option value="">Select account</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button id="save-income-source" type="submit" loading={loading}>Save income source</Button></form></Sheet>
    <Sheet open={Boolean(receive)} onClose={() => setReceive(null)} title={receiveFor ? 'Confirm payday' : 'Record income received'}>{receive && <form onSubmit={receiveIncome} className="space-y-4 pb-4"><p className="rounded-xl bg-surface-offset p-3 text-sm">Expected {receiveFor || expectedDate(receive)} from <strong>{receive.name}</strong>.</p><Input id="actual-income-amount" label="Amount received" type="number" min="0.01" step="0.01" value={receivedAmount} onChange={event => setReceivedAmount(event.target.value)} required /><DatePicker label="Date received" value={receivedOn} max={new Date().toISOString().slice(0, 10)} onChange={event => setReceivedOn(event.target.value)} required />{!incomeAlreadyInBalance && <Select label="Deposit into account" value={receivedAccountId} onChange={event => setReceivedAccountId(event.target.value)} required><option value="">Choose account</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>}<label className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-surface-card p-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={incomeAlreadyInBalance} onChange={event => setIncomeAlreadyInBalance(event.target.checked)} /><span><span className="block font-medium">Already included in my balance</span><span className="mt-0.5 block text-xs text-gray-500">Record it without adding the money a second time.</span></span></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button id="confirm-income-received" type="submit" loading={loading} disabled={!incomeAlreadyInBalance && !receivedAccountId}>Save income</Button></form>}</Sheet>
    <Sheet open={Boolean(edit)} onClose={() => setEdit(null)} title="Edit income source">{edit && <form onSubmit={saveEdit} className="space-y-4 pb-4"><Input id="edit-income-name" label="Name" value={form.name} onChange={f('name')} required /><Select id="edit-income-type" label="Income type" value={form.type} onChange={f('type')}><option value="SALARY">Salary</option><option value="FREELANCE">Freelance</option><option value="RENTAL">Rental income</option><option value="INTEREST">Interest</option><option value="OTHER">Other</option></Select><Select id="edit-income-rule" label="Payday" value={form.paydayRule} onChange={f('paydayRule')}><option value="DAY_OF_MONTH">A fixed day of the month</option><option value="LAST_WORKING_DAY">Last working day (Mon–Fri)</option></Select>{form.paydayRule === 'DAY_OF_MONTH' && <Input id="edit-income-payday" label="Day of month" type="number" min="1" max="31" value={form.payday} onChange={f('payday')} required />}<div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2"><Input id="edit-income-gross" label="Gross salary" type="number" min="0" step="0.01" value={form.grossAmount} onChange={f('grossAmount')} /><Input id="edit-income-deductions" label="Usual deductions" type="number" min="0" step="0.01" value={form.defaultDeductions} onChange={f('defaultDeductions')} /></div><Input id="edit-income-in-hand" label="Expected in-hand amount" type="number" min="0.01" step="0.01" value={form.expectedInHand} onChange={f('expectedInHand')} required /><Select id="edit-income-account" label="Receiving account" value={form.accountId} onChange={f('accountId')}><option value="">Select account</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button id="save-income-edit" type="submit" loading={loading}>Save changes</Button></form>}</Sheet>
  </PageContainer>
}
