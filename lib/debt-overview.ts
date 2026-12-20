import { summarizeLoan } from './loan-summary'
import { resolveLoanSchedule } from './loan-schedule'

const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export type DebtOverview = {
  activeCount: number
  principalOutstanding: number
  monthlyPayments: number
  principalReduced: number
  scheduledFutureInterest: number
  scheduledFuturePayable: number
}

export function buildDebtOverview(debts: any[], from: Date, to: Date): DebtOverview {
  const borrowed = debts.filter(debt => debt.direction === 'BORROWED')
  const active = borrowed.filter(debt => debt.isActive && Number(debt.remaining) > 0)
  const summaries = active.map(debt => summarizeLoan(debt))
  const inPeriod = (date: Date) => date >= from && date < to
  const monthlyPayments = active.reduce((sum, debt) => {
    const schedule = resolveLoanSchedule(debt)
    if (schedule.length) return sum + schedule.filter(item => item.dueDate >= from && item.dueDate < to).reduce((subtotal, item) => subtotal + item.amount, 0)
    if (debt.isRecurring && debt.paymentAmount) return sum + Math.min(Number(debt.paymentAmount), Number(debt.remaining))
    return sum
  }, 0)

  return {
    activeCount: active.length,
    principalOutstanding: money(summaries.reduce((sum, item) => sum + item.principalOutstanding, 0)),
    monthlyPayments: money(monthlyPayments),
    principalReduced: money(borrowed.reduce((sum, debt) => sum + (debt.payments || [])
      .filter((payment: any) => inPeriod(new Date(payment.paidDate)))
      .reduce((total: number, payment: any) => total + Number(payment.principalAmount ?? payment.amount), 0), 0)),
    scheduledFutureInterest: money(summaries.reduce((sum, item) => sum + item.futureInterest, 0)),
    scheduledFuturePayable: money(summaries.reduce((sum, item) => sum + item.futurePayable, 0)),
  }
}
