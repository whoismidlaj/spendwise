'use client'

import { CalendarDays, Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Card, ProgressBar } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { resolveLoanSchedule, paymentsByInstallment } from '@/lib/loan-schedule'
import { summarizeLoan } from '@/lib/loan-summary'
import { type Debt, typeLabels } from './types'

export function LoanCard({
  debt,
  onEdit,
  onDelete,
  onDetails,
}: {
  debt: Debt
  onEdit: () => void
  onDelete: () => void
  onDetails: () => void
}) {
  const summary = summarizeLoan(debt)
  const schedule = resolveLoanSchedule({ ...debt, startDate: debt.startDate ? new Date(debt.startDate) : null })
  const settled = paymentsByInstallment(schedule, debt.payments.map(item => ({ ...item, paidDate: new Date(item.paidDate) })))
  const nextInstallment = schedule.find(item => !settled.has(item.number))
  const progress = debt.amount > 0 ? Math.min(100, Math.max(0, ((debt.amount - debt.remaining) / debt.amount) * 100)) : 0

  return (
    <Card className="p-3.5 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2.5">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5"><p className="truncate font-semibold">{debt.name}</p><Badge className="shrink-0 bg-primary/10 text-[10px] text-primary">{typeLabels[debt.type]}</Badge>{debt.coveredBy && <Badge className="max-w-28 shrink-0 truncate bg-surface-offset text-[10px] text-gray-600">For {debt.coveredBy}</Badge>}</div>
          <p className="mt-1 truncate text-[11px] text-gray-500 sm:text-xs">
            {nextInstallment ? `Next ${new Date(nextInstallment.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${formatCurrency(nextInstallment.amount)}` : debt.deadline ? `Target ${new Date(debt.deadline).toLocaleDateString('en-IN')}` : 'No repayment date set'}
            {summary.scheduleSource === 'lender' ? ' · lender schedule' : ''}
          </p>
        </div>
        <div className="shrink-0 whitespace-nowrap text-right"><p className="text-sm font-bold tabular-nums min-[390px]:text-base">{formatCurrency(debt.remaining)}</p><p className="text-[10px] text-gray-500">principal left</p></div>
      </div>
      <div className="mt-3"><ProgressBar value={progress} max={100} /><div className="mt-1 flex justify-between text-[10px] text-gray-500"><span>{Math.round(progress)}% of principal repaid</span><span>{debt.payments.length} payment{debt.payments.length === 1 ? '' : 's'}</span></div></div>
      {summary.totalInstallments > 0 && <p className="mt-2 text-[11px] text-gray-500">Future payable {formatCurrency(summary.futurePayable)} · {formatCurrency(summary.futureInterest)} of it interest</p>}
      {debt.type === 'PAY_LATER' && <p className="mt-2 text-[11px] text-gray-500">Pay-later accounts are managed under Cards &amp; pay later.</p>}
      <div className="mt-3 flex justify-end gap-2 border-t border-border pt-3">
        <Button size="sm" variant="outline" onClick={onEdit} aria-label={`Edit ${debt.name}`}><Pencil size={13} aria-hidden /></Button>
        <Button size="sm" variant="outline" onClick={onDelete} aria-label={`Delete ${debt.name}`} className="text-danger"><Trash2 size={13} aria-hidden /></Button>
        <Button size="sm" onClick={onDetails} className="gap-1"><CalendarDays size={13} aria-hidden /> Details</Button>
      </div>
    </Card>
  )
}
