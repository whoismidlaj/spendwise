'use client'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, DatePicker, FormSection, InlineError, Input, Select } from '@/components/ui'
import { api, errorMessage } from '@/lib/client-api'
import { parseSchedule, type ScheduleRow as Row } from '@/lib/schedule-import'
import { CoverFields, coverBody, coverForm } from '../CoverFields'
import { today, type Debt, typeLabels } from './types'

type Mode = 'FIXED' | 'LENDER' | 'ONE_TIME'

export function LoanForm({ initial, onSuccess }: { initial?: Debt; onSuccess: () => void }) {
  const initialMode: Mode = initial ? (initial.installmentSchedule?.length ? 'LENDER' : initial.isRecurring ? 'FIXED' : 'ONE_TIME') : 'FIXED'
  const [mode, setMode] = useState<Mode>(initialMode)
  const [form, setForm] = useState({
    name: initial?.name ?? '', type: (initial?.type ?? 'LOAN') as Debt['type'], amount: initial ? String(initial.amount) : '', remaining: initial ? String(initial.remaining) : '',
    interestRate: String(initial?.interestRate ?? 0), paymentAmount: initial?.paymentAmount ? String(initial.paymentAmount) : '', totalInstallments: initial?.totalInstallments ? String(initial.totalInstallments) : '',
    startDate: initial?.startDate?.slice(0, 10) ?? today(), deadline: initial?.deadline?.slice(0, 10) ?? '', paidInstallments: '',
    totalInterestAmount: initial?.totalInterestAmount != null ? String(initial.totalInterestAmount) : '', totalRepaymentAmount: initial?.totalRepaymentAmount != null ? String(initial.totalRepaymentAmount) : '',
    priority: initial?.priority ?? 'MEDIUM', description: initial?.description ?? '',
  })
  const [rows, setRows] = useState<Row[]>(initial?.installmentSchedule?.map(item => ({ dueDate: item.dueDate.slice(0, 10), amount: String(item.amount), principal: item.principal != null ? String(item.principal) : '', interest: item.interest != null ? String(item.interest) : '' })) ?? [])
  const [cover, setCover] = useState(coverForm(initial))
  const [pasted, setPasted] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const field = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm(current => ({ ...current, [key]: event.target.value }))
  const num = (value: string) => value === '' ? undefined : Number(value)

  function applyPaste() {
    const parsed = parseSchedule(pasted)
    if (!parsed.length) { setError('No schedule rows found. Use one line per installment: date, amount, principal, interest.'); return }
    setError(''); setRows(parsed); setPasted('')
  }
  const updateRow = (index: number, key: keyof Row, value: string) => setRows(current => current.map((row, position) => position === index ? { ...row, [key]: value } : row))

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const body: Record<string, unknown> = {
        name: form.name, direction: 'BORROWED', type: form.type, amount: Number(form.amount), interestRate: Number(form.interestRate || 0),
        priority: form.priority, description: form.description || null,
        isRecurring: mode !== 'ONE_TIME',
        ...(mode === 'ONE_TIME' ? { coveredBy: null } : coverBody(cover)),
        paymentAmount: null, paymentDate: null, totalInstallments: null, startDate: null, deadline: null, installmentSchedule: null, totalInterestAmount: null, totalRepaymentAmount: null,
      }
      if (mode === 'FIXED') {
        const first = new Date(`${form.startDate}T12:00:00`)
        Object.assign(body, { paymentAmount: Number(form.paymentAmount), totalInstallments: Number(form.totalInstallments), startDate: form.startDate, paymentDate: first.getDate() })
        if (!initial && form.paidInstallments) body.paidInstallments = Number(form.paidInstallments)
      } else if (mode === 'LENDER') {
        if (!rows.length) throw new Error('Add the installment schedule from your lender')
        const schedule = rows.map(row => ({ dueDate: row.dueDate, amount: Number(row.amount), principal: num(row.principal), interest: num(row.interest) }))
        if (schedule.some(item => !item.dueDate || !Number.isFinite(item.amount))) throw new Error('Every installment needs a due date and an amount')
        Object.assign(body, {
          installmentSchedule: schedule, totalInstallments: schedule.length, startDate: schedule[0].dueDate, paymentDate: new Date(`${schedule[0].dueDate}T12:00:00`).getDate(),
          paymentAmount: schedule[0].amount, totalInterestAmount: num(form.totalInterestAmount) ?? null, totalRepaymentAmount: num(form.totalRepaymentAmount) ?? null,
        })
        if (!initial && form.paidInstallments) body.paidInstallments = Number(form.paidInstallments)
      } else body.deadline = form.deadline || null
      if (form.remaining !== '' && (initial || mode === 'LENDER')) body.remaining = Number(form.remaining)
      await api(initial ? `/api/debts/${initial.id}` : '/api/debts', { method: initial ? 'PATCH' : 'POST', body })
      onSuccess()
    } catch (cause) { setError(errorMessage(cause, 'Unable to save')) } finally { setSaving(false) }
  }

  const modes: Array<[Mode, string]> = [['FIXED', 'Fixed EMI'], ['LENDER', 'Lender schedule'], ['ONE_TIME', 'One-time debt']]
  return (
    <form onSubmit={submit} className="space-y-4 pb-5">
      <div role="radiogroup" aria-label="How is it repaid?" className="grid grid-cols-3 overflow-hidden rounded-xl border border-border">
        {modes.map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)} className={`min-h-[44px] px-1 text-xs font-medium ${mode === value ? 'bg-primary text-[var(--on-accent)]' : 'text-gray-500'}`}>{label}</button>)}
      </div>
      <p className="text-xs text-gray-500">{mode === 'FIXED' ? 'The app generates the schedule from the principal, interest rate and EMI.' : mode === 'LENDER' ? 'Enter the installments exactly as your lender lists them, including a different first or last installment.' : 'A single repayment by a target date.'}</p>
      <Select label="Type" value={form.type} onChange={field('type')}>{(['LOAN', 'PERSONAL', 'CREDIT_LINE'] as const).map(value => <option key={value} value={value}>{typeLabels[value]}</option>)}{form.type === 'PAY_LATER' && <option value="PAY_LATER">{typeLabels.PAY_LATER}</option>}</Select>
      <Input label="Loan or lender name" value={form.name} onChange={field('name')} required />
      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
        <Input label="Original principal" type="number" min="0.01" step="0.01" value={form.amount} onChange={field('amount')} required />
        <Input label="Interest % yearly" type="number" min="0" step="0.01" value={form.interestRate} onChange={field('interestRate')} />
      </div>
      {(initial || mode === 'LENDER') && <Input label="Principal outstanding now" type="number" min="0" step="0.01" value={form.remaining} onChange={field('remaining')} required={Boolean(initial)} placeholder={mode === 'LENDER' ? 'Defaults to original principal' : undefined} />}
      {mode === 'FIXED' && <>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2"><Input label="Regular EMI" type="number" min="0.01" step="0.01" value={form.paymentAmount} onChange={field('paymentAmount')} required /><Input label="Term (months)" type="number" min="1" value={form.totalInstallments} onChange={field('totalInstallments')} required /></div>
        <DatePicker label="First installment date" value={form.startDate} onChange={field('startDate')} required />
      </>}
      {mode === 'LENDER' && <FormSection title="Official totals" description="Optional. Use the totals printed by your lender when they differ from the sum of the rows.">
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2"><Input label="Total interest" type="number" min="0" step="0.01" value={form.totalInterestAmount} onChange={field('totalInterestAmount')} /><Input label="Total repayment" type="number" min="0" step="0.01" value={form.totalRepaymentAmount} onChange={field('totalRepaymentAmount')} /></div>
      </FormSection>}
      {mode === 'LENDER' && <FormSection title={`Installments (${rows.length})`}>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">Paste from a spreadsheet
          <textarea value={pasted} onChange={event => setPasted(event.target.value)} rows={3} placeholder={'2026-10-05, 6487, 2969, 3518\n2026-11-05, 6421, 3098, 3323'} className="rounded-xl border border-border bg-surface-card p-2 font-mono text-xs" />
        </label>
        <Button type="button" size="sm" variant="outline" onClick={applyPaste} disabled={!pasted.trim()}>Replace rows with pasted schedule</Button>
        {rows.length > 0 && <div className="max-h-72 space-y-2 overflow-y-auto">{rows.map((row, index) => (
          <div key={index} className="grid grid-cols-[1.6rem_minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_2.75rem] items-end gap-1 text-xs">
            <span className="pb-3 font-bold text-primary">{index + 1}</span>
            <Input label="Due" aria-label={`Installment ${index + 1} due date`} type="date" value={row.dueDate} onChange={event => updateRow(index, 'dueDate', event.target.value)} className="px-1.5 text-xs" />
            <Input label="Amount" aria-label={`Installment ${index + 1} amount`} type="number" step="0.01" value={row.amount} onChange={event => updateRow(index, 'amount', event.target.value)} className="px-1.5 text-xs" />
            <Input label="Principal" aria-label={`Installment ${index + 1} principal`} type="number" step="0.01" value={row.principal} onChange={event => updateRow(index, 'principal', event.target.value)} className="px-1.5 text-xs" />
            <Input label="Interest" aria-label={`Installment ${index + 1} interest`} type="number" step="0.01" value={row.interest} onChange={event => updateRow(index, 'interest', event.target.value)} className="px-1.5 text-xs" />
            <button type="button" aria-label={`Remove installment ${index + 1}`} onClick={() => setRows(current => current.filter((_, position) => position !== index))} className="flex h-11 w-11 items-center justify-center rounded-lg text-danger"><Trash2 size={14} aria-hidden /></button>
          </div>))}</div>}
        <Button type="button" size="sm" variant="outline" onClick={() => setRows(current => [...current, { dueDate: '', amount: '', principal: '', interest: '' }])} className="gap-1"><Plus size={13} aria-hidden /> Add installment</Button>
      </FormSection>}
      {mode === 'ONE_TIME' && <DatePicker label="Target repayment date" value={form.deadline} onChange={field('deadline')} />}
      {!initial && mode !== 'ONE_TIME' && <Input label="Installments already paid" type="number" min="0" step="1" value={form.paidInstallments} onChange={field('paidInstallments')} placeholder="0" />}
      {!initial && mode !== 'ONE_TIME' && <p className="-mt-2 text-xs text-gray-500">For a loan that started earlier: these installments are recorded as paid, with no account balance change.</p>}
      {mode !== 'ONE_TIME' && <CoverFields value={cover} onChange={setCover} />}
      <Select label="Priority" value={form.priority} onChange={field('priority')}><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></Select>
      <Input label="Notes (optional)" value={form.description} onChange={field('description')} />
      <InlineError message={error} />
      <Button type="submit" size="lg" loading={saving}>{initial ? 'Save changes' : 'Add loan or debt'}</Button>
    </form>
  )
}
