'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, HandCoins, ListChecks, Undo2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, InlineError, Input, LoadingState, PageContainer, RecordList, Select, Sheet, SlidingTabs, SummaryCard } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { ReceiptSheet, type CoverInfo } from '@/components/ReceiptSheet'
import type { Obligation, PaymentPlanningMode } from '@/lib/obligations'

type Account = { id: string; name: string }
type Row = Omit<Obligation, 'dueDate' | 'paidAt' | 'cover'> & { dueDate: string; paidAt?: string; cover?: CoverInfo; plannedAmount: number }
type Checklist = { month: string; paymentPlanningMode: PaymentPlanningMode; items: Row[]; summary: { total: number; paid: number; remaining: number; planned: number; forOthers: number; overdueCount: number } }
type Filter = 'ALL' | 'OVERDUE' | 'UPCOMING' | 'PAID'

const planModes: Array<{ id: PaymentPlanningMode; label: string }> = [
  { id: 'MINIMUMS_ONLY', label: 'Minimum due' },
  { id: 'FULL_CARD_DUES', label: 'Full dues' },
  { id: 'PRIORITY_PAYOFF', label: 'Min + extra' },
]
const planNote: Record<PaymentPlanningMode, string> = {
  MINIMUMS_ONLY: 'Cards show the minimum due. Loans and bills stay at their full amount.',
  FULL_CARD_DUES: 'Cards show the full due. Loans and bills stay at their full amount.',
  PRIORITY_PAYOFF: 'Cards show the minimum due. Your extra payoff budget is set and allocated on Home, and is not included here.',
}
const sourceLabel: Record<string, string> = { RECURRING: 'Recurring', LOAN: 'Loan', DEBT: 'Debt', CARD: 'Card bill' }
const WARNING_DAYS = 7
function CoverNote({ item }: { item: Row }) {
  const cover = item.cover!
  const own = item.amount - cover.share
  const daysLeft = (new Date(item.dueDate).getTime() - Date.now()) / 86400000
  const status = cover.outstanding === 0 ? `${cover.by} has paid you` : cover.received > 0 ? `${formatCurrency(cover.outstanding)} left from ${cover.by}` : `Waiting for ${cover.by}`
  const counted = item.status === 'PAID' ? '' : item.plannedAmount === 0 ? ' · not in your total' : own > 0 && cover.mode === 'EXCLUDE' ? ` · your share ${formatCurrency(own)}` : ` · ${formatCurrency(item.plannedAmount)} in your total`
  return <>
    <p className="mt-0.5 text-[11px] text-gray-500">{status}{counted}</p>
    {item.status !== 'PAID' && cover.outstanding > 0 && daysLeft <= WARNING_DAYS && <p className="mt-0.5 text-[11px] font-medium text-gray-700">The lender still expects {formatCurrency(item.amount)} from you.</p>}
  </>
}
const today = () => new Date().toLocaleDateString('en-CA')
const dayLabel = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const dateOnly = (date: string) => new Date(date).toLocaleDateString('en-CA')
const monthLabel = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
const currentMonth = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` }
const shiftMonth = (month: string, offset: number) => { const date = new Date(`${month}-01T12:00:00`); date.setMonth(date.getMonth() + offset); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` }

async function request(url: string, method: string, body: unknown) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Request failed')
}

function payRequest(item: Row, amount: number, accountId: string, paidDate: string, balanceAlreadyUpdated: boolean) {
  const due = dateOnly(item.dueDate)
  const account = balanceAlreadyUpdated ? {} : { accountId }
  if (item.sourceType === 'RECURRING') return request(`/api/payment-plans/${item.sourceId}/pay`, 'POST', { dueDate: due, amount: item.amount, paidDate, ...account, balanceAlreadyUpdated })
  if (item.sourceType === 'CARD') return request(`/api/credit-cards/${item.sourceId}/pay`, 'POST', { amount, ...account, dueDate: due, paidDate, balanceAlreadyUpdated })
  return request(`/api/debts/${item.sourceId}/pay`, 'POST', { amount: item.amount, ...account, paidDate, balanceAlreadyUpdated, ...(item.installmentNumber ? { installmentNumber: item.installmentNumber } : {}) })
}

function undoRequest(item: Row) {
  if (item.sourceType === 'RECURRING') return request(`/api/payment-plans/${item.sourceId}/pay`, 'DELETE', { dueDate: dateOnly(item.dueDate) })
  if (item.sourceType === 'CARD') return request(`/api/credit-cards/${item.sourceId}/pay`, 'DELETE', { paymentId: item.paymentId })
  return request(`/api/debts/${item.sourceId}/pay`, 'DELETE', { paymentId: item.paymentId })
}

export default function PaymentsPage() {
  const [data, setData] = useState<Checklist | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState<Row | null>(null)
  const [reviewQueue, setReviewQueue] = useState<Row[] | null>(null)
  const [reviewIndex, setReviewIndex] = useState(0)
  const [receiving, setReceiving] = useState<Row | null>(null)
  const [undoing, setUndoing] = useState<Row | null>(null)
  const [mode, setMode] = useState<PaymentPlanningMode>('MINIMUMS_ONLY')
  const [savingMode, setSavingMode] = useState(false)
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')
  const [paidDate, setPaidDate] = useState(today())
  const [balanceAlreadyUpdated, setBalanceAlreadyUpdated] = useState(false)
  const [month, setMonth] = useState(currentMonth())
  const [filter, setFilter] = useState<Filter>('ALL')

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('filter')
    if (requested === 'ALL' || requested === 'OVERDUE' || requested === 'UPCOMING' || requested === 'PAID') setFilter(requested)
  }, [])

  async function load() {
    setLoading(true); setError('')
    try {
      const [obligations, accountResponse] = await Promise.all([fetch(`/api/obligations?month=${month}`), fetch('/api/accounts')])
      if (!obligations.ok) throw new Error((await obligations.json()).error || 'Unable to load payments')
      const checklist: Checklist = await obligations.json()
      setData(checklist); setMode(checklist.paymentPlanningMode)
      if (accountResponse.ok) setAccounts(await accountResponse.json())
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load payments') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [month])

  async function run(action: () => Promise<void>, done: () => void) {
    setSaving(true); setError('')
    try { await action(); done(); await load() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update payment') } finally { setSaving(false) }
  }

  async function changeMode(next: PaymentPlanningMode) {
    if (savingMode || next === mode) return
    const previous = mode
    setMode(next); setSavingMode(true); setError('')
    try { await request('/api/settings', 'PATCH', { paymentPlanningMode: next }) } catch (cause) {
      setMode(previous); setError(cause instanceof Error ? cause.message : 'Unable to change payment plan'); setSavingMode(false); return
    }
    await load(); setSavingMode(false)
  }

  // Start from the plan's amount; once the minimum is covered, only the remaining bill is left to pay.
  const startingAmount = (item: Row) => String(item.plannedAmount || item.amount)

  function openPayment(item: Row) {
    setReviewQueue(null)
    setPaying(item)
    setAmount(startingAmount(item))
    setError('')
    setAccountId('')
    setPaidDate(today())
    setBalanceAlreadyUpdated(false)
  }

  function startOverdueReview(overdueItems: Row[]) {
    if (!overdueItems.length) return
    setReviewQueue(overdueItems)
    setReviewIndex(0)
    setPaying(overdueItems[0])
    setAmount(startingAmount(overdueItems[0]))
    setAccountId('')
    setPaidDate(today())
    setBalanceAlreadyUpdated(false)
    setError('')
  }

  function advanceReview() {
    if (!reviewQueue) return
    const nextIndex = reviewIndex + 1
    if (nextIndex >= reviewQueue.length) {
      setReviewQueue(null)
      setPaying(null)
      return
    }
    setReviewIndex(nextIndex)
    setPaying(reviewQueue[nextIndex])
    setAmount(startingAmount(reviewQueue[nextIndex]))
    setAccountId('')
    setPaidDate(today())
    setBalanceAlreadyUpdated(false)
    setError('')
  }

  const items = data?.items ?? []
  const filters: Array<{ id: Filter; label: string; detail: string }> = [
    { id: 'ALL', label: 'All', detail: String(items.length) },
    { id: 'OVERDUE', label: 'Overdue', detail: String(items.filter(item => item.status === 'OVERDUE').length) },
    { id: 'UPCOMING', label: 'Upcoming', detail: String(items.filter(item => item.status === 'UPCOMING').length) },
    { id: 'PAID', label: 'Paid', detail: String(items.filter(item => item.status === 'PAID').length) },
  ]
  const visibleItems = filter === 'ALL' ? items : items.filter(item => item.status === filter)
  // Fully covered and not counted. Overdue ones stay under Overdue, because the lender expects them from the user.
  const isForOthers = (item: Row) => Boolean(item.cover) && item.plannedAmount === 0
  const groups = [
    { title: 'Overdue', rows: visibleItems.filter(item => item.status === 'OVERDUE') },
    { title: 'Upcoming', rows: visibleItems.filter(item => item.status === 'UPCOMING' && !isForOthers(item)) },
    { title: 'For others', rows: visibleItems.filter(item => item.status === 'UPCOMING' && isForOthers(item)) },
    { title: 'Paid', rows: visibleItems.filter(item => item.status === 'PAID') },
  ].filter(group => group.rows.length)

  return <PageContainer>
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface-card px-2 py-2 shadow-sm">
      <Button variant="ghost" size="sm" aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))}><ChevronLeft size={18} aria-hidden /></Button>
      <div className="text-center"><p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Payment plan</p><p className="text-sm font-bold">{monthLabel(month)}</p></div>
      <Button variant="ghost" size="sm" aria-label="Next month" onClick={() => setMonth(value => shiftMonth(value, 1))}><ChevronRight size={18} aria-hidden /></Button>
    </div>
    <SummaryCard label="Still to handle" value={formatCurrency(data?.summary.planned ?? 0)} detail={`${data && data.summary.planned !== data.summary.remaining ? `${formatCurrency(data.summary.remaining)} with full card dues · ` : ''}${data?.summary.forOthers ? `${formatCurrency(data.summary.forOthers)} more for others · ` : ''}${formatCurrency(data?.summary.paid ?? 0)} paid · ${data?.summary.overdueCount ? `${data.summary.overdueCount} overdue` : 'Nothing overdue'}`} />
    {data && <section aria-label="Card payment plan" aria-busy={savingMode} className="space-y-2">
      <SlidingTabs label="Card payment plan" active={mode} onChange={id => changeMode(id as PaymentPlanningMode)} items={planModes} />
      <p role="status" className="px-1 text-xs text-gray-500">{savingMode ? 'Updating amounts…' : planNote[mode]}</p>
    </section>}
    <InlineError message={error} />
    {loading && !data ? <LoadingState label="Loading payments…" /> : items.length === 0 ? <EmptyState icon={<CalendarClock />} title="No payments this month" description="Recurring payments, loans, and card bills added in Accounts appear here." /> : <>
      <SlidingTabs label="Payment filters" active={filter} onChange={id => setFilter(id as Filter)} shape="pill" items={filters.map(({ id, label, detail }) => ({ id, label, detail }))} />
      {groups.map(group => <section key={group.title} aria-label={group.title} className="space-y-2">
      <div className="flex items-center justify-between gap-3 px-1"><h2 className="text-sm font-semibold text-gray-500">{group.title} · {group.rows.length}</h2>{group.title === 'Overdue' && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => startOverdueReview(group.rows)}><ListChecks size={14} aria-hidden />Review all</Button>}</div>
      <RecordList label={group.title}>{group.rows.map(item => <li key={item.key} className={`flex items-center gap-3 px-3.5 py-3.5 ${item.status === 'PAID' ? 'opacity-70' : ''}`}>
        <div className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl ${item.status === 'OVERDUE' ? 'bg-danger/10 text-danger' : item.status === 'PAID' ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary'}`}>{item.status === 'PAID' ? <CheckCircle2 size={15} aria-hidden /> : <CalendarClock size={15} aria-hidden />}<span className="text-[9px] font-bold">{new Date(item.dueDate).getDate()}</span></div>
        <div className="min-w-0 flex-1"><div className="flex items-center gap-1.5"><p className="truncate text-sm font-semibold">{item.name}</p>{item.installmentNumber && <Badge className="text-[10px]">#{item.installmentNumber}</Badge>}</div>
          <p className="mt-0.5 truncate text-[11px] text-gray-500">{dayLabel(item.dueDate)} · {item.isRequired ? 'Required' : 'Optional'} · {sourceLabel[item.sourceType]}{item.status === 'PAID' && item.paidAt ? ` · paid ${dayLabel(item.paidAt)}` : ''}{item.interest !== undefined && item.principal !== undefined ? ` · ${formatCurrency(item.principal)} principal, ${formatCurrency(item.interest)} interest` : ''}</p>
          {item.cover && <CoverNote item={item} />}
          {item.sourceType === 'CARD' && item.status !== 'PAID' && <p className="mt-0.5 text-[11px] text-gray-500">{item.reserves !== 'MINIMUM' ? <>No minimum entered, showing full due. <Link href="/accounts?section=cards" className="font-semibold text-primary underline">Add it in Cards</Link></> : item.reservedAmount === 0 ? `Minimum paid · ${formatCurrency(item.amount)} of the bill left` : `Minimum ${formatCurrency(item.reservedAmount)} · Full ${formatCurrency(item.amount)}`}</p>}</div>
        <div className="flex shrink-0 flex-col items-end"><p className="text-sm font-bold tabular-nums">{formatCurrency(item.cover ? item.amount : item.plannedAmount)}</p>
          {item.actions.includes('pay') && <Button size="sm" className="mt-1 gap-1" onClick={() => openPayment(item)} aria-label={`Record payment for ${item.name}`}><CheckCircle2 size={13} aria-hidden /> Record payment</Button>}
          {item.cover && <Button size="sm" variant="outline" className="mt-1 gap-1" onClick={() => setReceiving(item)} aria-label={`${item.cover.outstanding > 0 ? 'Record money received' : 'View money received'} from ${item.cover.by} for ${item.name}`}><HandCoins size={13} aria-hidden /> {item.cover.outstanding > 0 ? 'Received' : 'Money in'}</Button>}
          {item.actions.includes('unpay') && <Button size="sm" variant="outline" className="mt-1 gap-1" onClick={() => setUndoing(item)} aria-label={item.status === 'PAID' ? `Mark ${item.name} unpaid` : `Undo last payment for ${item.name}`}><Undo2 size={13} aria-hidden /> Undo</Button>}</div>
      </li>)}</RecordList></section>)}
      {visibleItems.length === 0 && <EmptyState title={`No ${filter === 'UPCOMING' ? 'upcoming' : filter.toLowerCase()} payments`} description="Try another filter or add a payment source under Accounts." />}
    </>}

    <Sheet open={Boolean(paying)} onClose={() => { setPaying(null); setReviewQueue(null) }} title={reviewQueue ? `Review overdue · ${reviewIndex + 1} of ${reviewQueue.length}` : paying?.status === 'OVERDUE' ? 'Record missed payment' : 'Record payment'}>{paying && <form className="space-y-4 pb-4" onSubmit={event => { event.preventDefault(); run(() => payRequest(paying, Number(amount), accountId, paidDate, balanceAlreadyUpdated), () => reviewQueue ? advanceReview() : setPaying(null)) }}>
      {reviewQueue && <div className="h-1.5 overflow-hidden rounded-full bg-surface-offset" role="progressbar" aria-label="Overdue review progress" aria-valuemin={0} aria-valuemax={reviewQueue.length} aria-valuenow={reviewIndex + 1}><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((reviewIndex + 1) / reviewQueue.length) * 100}%` }} /></div>}
      <div className="rounded-xl bg-surface-offset p-3"><p className="font-semibold">{paying.name}</p><p className="mt-1 text-sm text-gray-500">Originally due {dayLabel(paying.dueDate)} · {formatCurrency(paying.amount)}</p>{paying.status === 'OVERDUE' && <p className="mt-2 text-xs text-gray-600">Recording it now keeps the original due date and saves the date you actually paid.</p>}</div>
      {paying.sourceType === 'CARD' && <div className="space-y-2">
        <Input label="Amount paid" type="number" inputMode="decimal" min="0.01" step="0.01" max={paying.amount} value={amount} onChange={event => setAmount(event.target.value)} required />
        <div className="flex flex-wrap gap-2">
          {paying.reserves === 'MINIMUM' && paying.reservedAmount > 0 && <Button type="button" size="sm" variant="outline" onClick={() => setAmount(String(paying.reservedAmount))}>Minimum {formatCurrency(paying.reservedAmount)}</Button>}
          <Button type="button" size="sm" variant="outline" onClick={() => setAmount(String(paying.amount))}>Full {formatCurrency(paying.amount)}</Button>
        </div>
        {paying.reserves !== 'MINIMUM' && <p className="text-xs text-gray-500">No minimum due is entered for this card.</p>}
      </div>}
      <Input label={paying.status === 'OVERDUE' ? 'When did you pay?' : 'Payment date'} type="date" value={paidDate} max={today()} onChange={event => setPaidDate(event.target.value)} required />{!balanceAlreadyUpdated && <Select label="Paid from account" value={accountId} onChange={event => setAccountId(event.target.value)} required><option value="">Select account</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</Select>}<label className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-surface-card p-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={balanceAlreadyUpdated} onChange={event => { setBalanceAlreadyUpdated(event.target.checked); if (event.target.checked) setAccountId('') }} /><span><span className="block font-medium">I already updated my account balance</span><span className="mt-0.5 block text-xs text-gray-500">Save the payment without subtracting it again.</span></span></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<div className="flex flex-col gap-2 min-[380px]:flex-row"><Button type="submit" loading={saving} disabled={!balanceAlreadyUpdated && !accountId} className="flex-1">{reviewQueue ? 'Save & next' : 'Save payment'}{reviewQueue && <ArrowRight size={15} aria-hidden />}</Button>{reviewQueue && <Button type="button" variant="outline" disabled={saving} onClick={advanceReview}>Not paid yet</Button>}</div></form>}</Sheet>
    <ReceiptSheet target={receiving?.cover ? { key: receiving.key, name: receiving.name, dueDate: receiving.dueDate, cover: receiving.cover } : null} accounts={accounts} onClose={() => setReceiving(null)} onChanged={load} />
    <Sheet open={Boolean(undoing)} onClose={() => setUndoing(null)} title={undoing?.status === 'PAID' ? 'Mark payment as unpaid' : 'Undo last payment'}>{undoing && <div className="space-y-4 pb-4"><p className="text-sm text-gray-600">This removes the {undoing.sourceType === 'CARD' ? 'latest ' : ''}payment record for {undoing.name} and restores the amount owed.{undoing.paymentAccountId ? ` It also returns ${formatCurrency(undoing.paymentAmount ?? undoing.amount)} to the account balance.` : ' Your account balance will not change.'}</p>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button loading={saving} onClick={() => run(() => undoRequest(undoing), () => setUndoing(null))}>{undoing.status === 'PAID' ? 'Mark unpaid' : 'Undo payment'}</Button></div>}</Sheet>
  </PageContainer>
}
