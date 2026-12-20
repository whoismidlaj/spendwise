'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CircleDollarSign, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, DatePicker, EmptyState, Input, PageContainer, Select, Sheet, SummaryCard } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { EXPENSE_CATEGORIES, expenseCategoryLabel, expensePaymentMethod, localDateKey, type ExpenseCategory } from '@/lib/expenses'

type Account = { id: string; name: string; balance: number }
type CreditCard = { id: string; name: string; bank: string; type: 'CARD' | 'PAYLATER'; usedLimit: number; totalLimit: number }
type Expense = { id: string; name: string; amount: number; category: ExpenseCategory; date: string; accountId: string | null; creditCardId: string | null; account: { id: string; name: string } | null; creditCard: { id: string; name: string; bank: string; type: string } | null }
type FormState = { name: string; amount: string; category: ExpenseCategory; date: string; paymentMethod: string }
const blankForm = (): FormState => ({ name: '', amount: '', category: 'FOOD', date: localDateKey(), paymentMethod: '' })

function monthKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` }
function monthLabel(key: string) { const [year, month] = key.split('-').map(Number); return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }

export function ExpenseTracker() {
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [cards, setCards] = useState<CreditCard[]>([])
  const [editing, setEditing] = useState<Expense | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [removing, setRemoving] = useState<Expense | null>(null)
  const [form, setForm] = useState<FormState>(blankForm())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [expenseResponse, accountResponse, cardResponse] = await Promise.all([
        fetch(`/api/transactions?scope=everyday&month=${month}&limit=200`),
        fetch('/api/accounts'),
        fetch('/api/credit-cards'),
      ])
      if (!expenseResponse.ok || !accountResponse.ok || !cardResponse.ok) throw new Error('Unable to load expenses')
      const expenseData = await expenseResponse.json()
      setExpenses(expenseData.transactions)
      setAccounts(await accountResponse.json())
      setCards(await cardResponse.json())
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load expenses') }
  }, [month])
  useEffect(() => { void load() }, [load])

  const total = useMemo(() => expenses.reduce((sum, expense) => sum + Number(expense.amount), 0), [expenses])
  function startAdd() {
    setEditing(null)
    setForm({ ...blankForm(), paymentMethod: accounts[0] ? `account:${accounts[0].id}` : cards[0] ? `card:${cards[0].id}` : '' })
    setError('')
    setFormOpen(true)
  }
  function startEdit(expense: Expense) {
    setEditing(expense)
    const paymentMethod = expense.accountId ? `account:${expense.accountId}` : expense.creditCardId ? `card:${expense.creditCardId}` : ''
    setForm({ name: expense.name, amount: String(expense.amount), category: expense.category, date: expense.date.slice(0, 10), paymentMethod })
    setError('')
    setFormOpen(true)
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true); setError('')
    try {
      const response = await fetch(editing ? `/api/transactions/${editing.id}` : '/api/transactions', {
        method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, amount: Number(form.amount), category: form.category, date: form.date, ...expensePaymentMethod(form.paymentMethod) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to save expense')
      setEditing(null); setFormOpen(false)
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save expense') }
    finally { setLoading(false) }
  }
  async function removeExpense() {
    if (!removing) return
    const response = await fetch(`/api/transactions/${removing.id}`, { method: 'DELETE' })
    const data = await response.json()
    if (!response.ok) { setError(data.error || 'Unable to delete expense'); setRemoving(null); return }
    setRemoving(null)
    await load()
  }
  function moveMonth(delta: number) {
    const [year, monthNumber] = month.split('-').map(Number)
    setMonth(monthKey(new Date(year, monthNumber - 1 + delta, 1)))
  }

  return <PageContainer>
    <header className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.15em] text-primary">Everyday spending</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Expenses</h2><p className="mt-1 text-sm text-gray-500">Log what you spend when it’s convenient.</p></div><Button onClick={startAdd} className="shrink-0 gap-1.5 px-3"><Plus size={16} aria-hidden /><span className="hidden min-[380px]:inline">Add expense</span><span className="min-[380px]:hidden">Add</span></Button></header>

    <SummaryCard label="Tracked this month" value={formatCurrency(total)} detail={`${expenses.length} item${expenses.length === 1 ? '' : 's'} logged. Your other spending can still be reflected by adjusting account balances.`} />

    <Card className="flex items-center justify-between gap-3 p-2"><button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)} className="grid size-11 shrink-0 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><ChevronLeft size={20} aria-hidden /></button><p className="text-sm font-semibold">{monthLabel(month)}</p><button type="button" aria-label="Next month" disabled={month >= monthKey(new Date())} onClick={() => moveMonth(1)} className="grid size-11 shrink-0 place-items-center rounded-full text-gray-600 hover:bg-surface-offset disabled:opacity-40"><ChevronRight size={20} aria-hidden /></button></Card>

    {error && !editing && <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
    {expenses.length ? <Card className="overflow-hidden"><ul aria-label={`${monthLabel(month)} expenses`} className="divide-y divide-border">{expenses.map(expense => <li key={expense.id} className="flex items-center gap-3 p-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><ReceiptText size={18} aria-hidden /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{expense.name}</p><p className="mt-0.5 truncate text-xs text-gray-500">{new Date(expense.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {expenseCategoryLabel(expense.category)}{expense.account ? ` · ${expense.account.name}` : expense.creditCard ? ` · ${expense.creditCard.name}` : ' · no balance change'}</p></div><div className="flex shrink-0 flex-col items-end gap-1"><p className="text-sm font-bold tabular-nums">−{formatCurrency(expense.amount)}</p><div className="flex"><button type="button" onClick={() => startEdit(expense)} aria-label={`Edit ${expense.name}`} className="grid size-9 place-items-center rounded-full text-gray-500 hover:bg-surface-offset"><Pencil size={15} aria-hidden /></button><button type="button" onClick={() => setRemoving(expense)} aria-label={`Delete ${expense.name}`} className="grid size-9 place-items-center rounded-full text-gray-500 hover:bg-danger/10 hover:text-danger"><Trash2 size={15} aria-hidden /></button></div></div></li>)}</ul></Card> : <EmptyState icon={<CircleDollarSign size={24} />} title="No expenses logged this month" description="Add a purchase in a few taps. Logging every expense is optional." action={<Button variant="outline" onClick={startAdd} className="gap-1.5"><Plus size={15} aria-hidden /> Add an expense</Button>} />}

    <Sheet open={formOpen} onClose={() => { setEditing(null); setFormOpen(false); setForm(blankForm()) }} title={editing ? 'Edit expense' : 'Add expense'}>
      <form onSubmit={save} className="space-y-4 pb-4"><Input label="What was it?" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} placeholder="Coffee, groceries…" maxLength={80} required /><div className="grid grid-cols-2 gap-3"><Input label="Amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={event => setForm(current => ({ ...current, amount: event.target.value }))} required /><Select label="Category" value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value as ExpenseCategory }))}>{EXPENSE_CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</Select></div><DatePicker label="Date spent" value={form.date} max={localDateKey()} onChange={event => setForm(current => ({ ...current, date: event.target.value }))} required />
        <Select label="Payment method" value={form.paymentMethod} onChange={event => setForm(current => ({ ...current, paymentMethod: event.target.value }))}><option value="">No balance change / already reflected</option>{accounts.length > 0 && <optgroup label="Bank, wallet or cash">{accounts.map(account => <option key={account.id} value={`account:${account.id}`}>{account.name} · {formatCurrency(account.balance)}</option>)}</optgroup>}{cards.length > 0 && <optgroup label="Credit card or pay later">{cards.map(card => <option key={card.id} value={`card:${card.id}`}>{card.name} · {card.bank} · {formatCurrency(card.totalLimit - card.usedLimit)} available</option>)}</optgroup>}</Select>
        <p className="-mt-2 text-xs text-gray-500">Cash and bank purchases reduce the selected balance. Card purchases increase card usage. The “no balance change” option is for purchases already reflected in your balances.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button type="submit" loading={loading}>{editing ? 'Save changes' : 'Save expense'}</Button>
      </form>
    </Sheet>
    <ConfirmDialog open={Boolean(removing)} title="Delete expense" destructive confirmLabel="Delete" message={`Delete ${removing?.name ?? 'this expense'}? Any linked account balance or card usage will be reversed.`} onConfirm={removeExpense} onCancel={() => setRemoving(null)} />
  </PageContainer>
}
