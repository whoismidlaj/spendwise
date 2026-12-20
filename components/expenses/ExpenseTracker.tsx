'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CircleDollarSign, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, DatePicker, EmptyState, Input, PageContainer, Select, Sheet, SummaryCard } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { EXPENSE_CATEGORIES, expenseCategoryLabel, localDateKey, type ExpenseCategory } from '@/lib/expenses'

type Account = { id: string; name: string; balance: number }
type Expense = { id: string; name: string; amount: number; category: ExpenseCategory; date: string; accountId: string | null; account: { id: string; name: string } | null }
type FormState = { name: string; amount: string; category: ExpenseCategory; date: string; accountId: string; alreadyInBalance: boolean }
const blankForm = (): FormState => ({ name: '', amount: '', category: 'FOOD', date: localDateKey(), accountId: '', alreadyInBalance: false })

function monthKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` }
function monthLabel(key: string) { const [year, month] = key.split('-').map(Number); return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }

export function ExpenseTracker() {
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [editing, setEditing] = useState<Expense | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [removing, setRemoving] = useState<Expense | null>(null)
  const [form, setForm] = useState<FormState>(blankForm())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [expenseResponse, accountResponse] = await Promise.all([
        fetch(`/api/transactions?scope=everyday&month=${month}&limit=200`),
        fetch('/api/accounts'),
      ])
      if (!expenseResponse.ok || !accountResponse.ok) throw new Error('Unable to load expenses')
      const expenseData = await expenseResponse.json()
      setExpenses(expenseData.transactions)
      setAccounts(await accountResponse.json())
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load expenses') }
  }, [month])
  useEffect(() => { void load() }, [load])

  const total = useMemo(() => expenses.reduce((sum, expense) => sum + Number(expense.amount), 0), [expenses])
  function startAdd() {
    setEditing(null)
    setForm({ ...blankForm(), accountId: accounts[0]?.id ?? '' })
    setError('')
    setFormOpen(true)
  }
  function startEdit(expense: Expense) {
    setEditing(expense)
    setForm({ name: expense.name, amount: String(expense.amount), category: expense.category, date: expense.date.slice(0, 10), accountId: expense.accountId ?? '', alreadyInBalance: false })
    setError('')
    setFormOpen(true)
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true); setError('')
    try {
      const response = await fetch(editing ? `/api/transactions/${editing.id}` : '/api/transactions', {
        method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, amount: Number(form.amount), category: form.category, date: form.date, accountId: form.alreadyInBalance ? null : form.accountId || null }),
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
    {expenses.length ? <Card className="overflow-hidden"><ul aria-label={`${monthLabel(month)} expenses`} className="divide-y divide-border">{expenses.map(expense => <li key={expense.id} className="flex items-center gap-3 p-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><ReceiptText size={18} aria-hidden /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{expense.name}</p><p className="mt-0.5 truncate text-xs text-gray-500">{new Date(expense.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {expenseCategoryLabel(expense.category)}{expense.account ? ` · ${expense.account.name}` : ' · balance already updated'}</p></div><div className="flex shrink-0 flex-col items-end gap-1"><p className="text-sm font-bold tabular-nums">−{formatCurrency(expense.amount)}</p><div className="flex"><button type="button" onClick={() => startEdit(expense)} aria-label={`Edit ${expense.name}`} className="grid size-9 place-items-center rounded-full text-gray-500 hover:bg-surface-offset"><Pencil size={15} aria-hidden /></button><button type="button" onClick={() => setRemoving(expense)} aria-label={`Delete ${expense.name}`} className="grid size-9 place-items-center rounded-full text-gray-500 hover:bg-danger/10 hover:text-danger"><Trash2 size={15} aria-hidden /></button></div></div></li>)}</ul></Card> : <EmptyState icon={<CircleDollarSign size={24} />} title="No expenses logged this month" description="Add a purchase in a few taps. Logging every expense is optional." action={<Button variant="outline" onClick={startAdd} className="gap-1.5"><Plus size={15} aria-hidden /> Add an expense</Button>} />}

    <Sheet open={formOpen} onClose={() => { setEditing(null); setFormOpen(false); setForm(blankForm()) }} title={editing ? 'Edit expense' : 'Add expense'}>
      <form onSubmit={save} className="space-y-4 pb-4"><Input label="What was it?" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} placeholder="Coffee, groceries…" maxLength={80} required /><div className="grid grid-cols-2 gap-3"><Input label="Amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={event => setForm(current => ({ ...current, amount: event.target.value }))} required /><Select label="Category" value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value as ExpenseCategory }))}>{EXPENSE_CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</Select></div><DatePicker label="Date spent" value={form.date} max={localDateKey()} onChange={event => setForm(current => ({ ...current, date: event.target.value }))} required />
        {!form.alreadyInBalance && <Select label="Paid from" value={form.accountId} onChange={event => setForm(current => ({ ...current, accountId: event.target.value }))}><option value="">Don’t update an account balance</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name} · {formatCurrency(account.balance)}</option>)}</Select>}
        <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-surface-card p-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={form.alreadyInBalance} onChange={event => setForm(current => ({ ...current, alreadyInBalance: event.target.checked }))} /><span><span className="block font-medium">Already included in my balance</span><span className="mt-0.5 block text-xs text-gray-500">Save it in spending history without subtracting money again.</span></span></label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}<Button type="submit" loading={loading}>{editing ? 'Save changes' : 'Save expense'}</Button>
      </form>
    </Sheet>
    <ConfirmDialog open={Boolean(removing)} title="Delete expense" destructive confirmLabel="Delete" message={`Delete ${removing?.name ?? 'this expense'}? If it changed an account balance, that amount will be returned.`} onConfirm={removeExpense} onCancel={() => setRemoving(null)} />
  </PageContainer>
}
