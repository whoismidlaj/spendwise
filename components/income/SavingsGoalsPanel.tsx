'use client'

import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { CheckCircle2, Edit2, Flag, Plus, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, DatePicker, Input, Select, Sheet } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'

type Goal = {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  monthlyContribution: number
  targetDate?: string | null
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  isActive: boolean
  completedAt?: string | null
}

type GoalFormValues = {
  name: string
  targetAmount: string
  currentAmount: string
  monthlyContribution: string
  targetDate: string
  priority: Goal['priority']
}

const blankForm: GoalFormValues = {
  name: '',
  targetAmount: '',
  currentAmount: '0',
  monthlyContribution: '0',
  targetDate: '',
  priority: 'MEDIUM',
}

function GoalProgress({ goals }: { goals: Goal[] }) {
  const totalTarget = goals.reduce((sum, goal) => sum + Number(goal.targetAmount), 0)
  const totalSaved = goals.reduce((sum, goal) => sum + Number(goal.currentAmount), 0)
  const monthlyPlan = goals.reduce((sum, goal) => {
    const remaining = Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount))
    return sum + Math.min(Number(goal.monthlyContribution), remaining)
  }, 0)
  const progress = totalTarget > 0 ? Math.min(100, totalSaved / totalTarget * 100) : 0

  return (
    <Card className="p-3.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-gray-500">Progress · {formatCurrency(monthlyPlan)} / month planned</span>
        <span className="shrink-0 font-bold tabular-nums">{formatCurrency(totalSaved)} / {formatCurrency(totalTarget)}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-offset">
        <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
    </Card>
  )
}

function GoalCard({ goal, onEdit, onDelete }: { goal: Goal; onEdit: () => void; onDelete: () => void }) {
  const progress = goal.targetAmount > 0 ? Math.min(100, goal.currentAmount / goal.targetAmount * 100) : 0
  const target = goal.targetDate
    ? `Target ${new Date(goal.targetDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`
    : 'No target date'

  return (
    <Card className="p-3.5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Flag size={17} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold">{goal.name}</p>
            {goal.completedAt && <CheckCircle2 size={15} className="shrink-0 text-success" aria-label="Completed" />}
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {target} · {formatCurrency(goal.monthlyContribution)} / month · {goal.priority.toLowerCase()} priority
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-offset">
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            {formatCurrency(goal.currentAmount)} of {formatCurrency(goal.targetAmount)} · {Math.round(progress)}%
          </p>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${goal.name}`}><Edit2 size={14} /></Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Delete ${goal.name}`} className="text-danger"><Trash2 size={14} /></Button>
        </div>
      </div>
    </Card>
  )
}

function GoalForm({
  values,
  setValues,
  onSubmit,
  loading,
  error,
}: {
  values: GoalFormValues
  setValues: Dispatch<SetStateAction<GoalFormValues>>
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  loading: boolean
  error: string
}) {
  const set = (key: keyof GoalFormValues, value: string) => setValues(current => ({ ...current, [key]: value }))

  return (
    <form onSubmit={onSubmit} className="space-y-4 pb-4">
      <Input label="Goal name" value={values.name} onChange={event => set('name', event.target.value)} placeholder="e.g. Emergency fund" required />
      <div className="grid grid-cols-2 gap-3">
        <Input label="Target amount" type="number" min="0.01" step="0.01" value={values.targetAmount} onChange={event => set('targetAmount', event.target.value)} required />
        <Input label="Already saved" type="number" min="0" step="0.01" value={values.currentAmount} onChange={event => set('currentAmount', event.target.value)} required />
      </div>
      <Input
        label="Plan to save each month"
        type="number"
        min="0"
        max={Math.max(0, Number(values.targetAmount || 0) - Number(values.currentAmount || 0))}
        step="0.01"
        value={values.monthlyContribution}
        onChange={event => set('monthlyContribution', event.target.value)}
        required
      />
      <p className="-mt-3 text-xs leading-5 text-gray-500">This amount is reserved in your monthly plan. Spendwise will not move money automatically.</p>
      <DatePicker label="Target date (optional)" value={values.targetDate} onChange={event => set('targetDate', event.target.value)} />
      <Select label="Priority" value={values.priority} onChange={event => set('priority', event.target.value as Goal['priority'])}>
        <option value="HIGH">High priority</option>
        <option value="MEDIUM">Medium priority</option>
        <option value="LOW">Low priority</option>
      </Select>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" loading={loading} size="lg">Save goal</Button>
    </form>
  )
}

export function SavingsGoalsPanel() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [sheet, setSheet] = useState<{ edit?: Goal } | null>(null)
  const [form, setForm] = useState<GoalFormValues>(blankForm)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const response = await fetch('/api/savings-goals')
    if (!response.ok) throw new Error('Unable to load savings goals')
    setGoals(await response.json())
  }

  useEffect(() => {
    load().catch(cause => setError(cause instanceof Error ? cause.message : 'Unable to load savings goals'))
  }, [])

  const activeGoals = useMemo(() => goals.filter(goal => goal.isActive), [goals])

  function open(goal?: Goal) {
    setError('')
    setForm(goal ? {
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      currentAmount: String(goal.currentAmount),
      monthlyContribution: String(goal.monthlyContribution),
      targetDate: goal.targetDate?.slice(0, 10) ?? '',
      priority: goal.priority,
    } : blankForm)
    setSheet({ edit: goal })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const remaining = Math.max(0, Number(form.targetAmount) - Number(form.currentAmount || 0))
      const response = await fetch(sheet?.edit ? `/api/savings-goals/${sheet.edit.id}` : '/api/savings-goals', {
        method: sheet?.edit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          targetAmount: Number(form.targetAmount),
          currentAmount: Number(form.currentAmount || 0),
          monthlyContribution: Math.min(Number(form.monthlyContribution || 0), remaining),
          targetDate: form.targetDate || null,
          priority: form.priority,
        }),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to save goal')
      setSheet(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save goal')
    } finally {
      setLoading(false)
    }
  }

  async function remove() {
    if (!deleting) return
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/savings-goals/${deleting.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Unable to delete goal')
      setDeleting(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete goal')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-2.5">
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-semibold">Savings goals</h2>
          <p className="text-xs text-gray-500">Plan monthly contributions without confusing them with available cash.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => open()} className="shrink-0 gap-1"><Plus size={14} /> Add</Button>
      </div>

      <GoalProgress goals={activeGoals} />
      {activeGoals.length === 0 ? (
        <Card className="p-5 text-center text-sm text-gray-500">
          <Flag className="mx-auto mb-2 text-primary" size={20} />
          <p className="font-semibold text-gray-900">No savings goals yet</p>
          <p className="mt-1">Add an emergency fund, travel goal, or anything you want to protect.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {activeGoals.map(goal => <GoalCard key={goal.id} goal={goal} onEdit={() => open(goal)} onDelete={() => setDeleting(goal)} />)}
        </div>
      )}
      {error && !sheet && <p role="alert" className="text-sm text-danger">{error}</p>}

      <Sheet open={Boolean(sheet)} onClose={() => setSheet(null)} title={sheet?.edit ? 'Edit savings goal' : 'Add savings goal'}>
        {sheet && <GoalForm values={form} setValues={setForm} onSubmit={save} loading={loading} error={error} />}
      </Sheet>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete savings goal"
        destructive
        confirmLabel="Delete"
        loading={loading}
        error={error}
        message={`Delete ${deleting?.name ?? 'this goal'}? Its progress will be removed.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </section>
  )
}
