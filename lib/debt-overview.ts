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
  // Shares other people pay back; not included in the figures above.
  forOthers: { count: number; principalOutstanding: number; monthlyPayments: number }
}

// How much of a debt is the user's own: 1 when nobody covers it, 0 when someone covers all of it.
function ownRatio(debt: any) {
  if (!debt.coveredBy || !debt.isRecurring) return 1
  if (debt.coveredAmount == null || !Number(debt.paymentAmount)) return 0
  return Math.max(0, 1 - Number(debt.coveredAmount) / Number(debt.paymentAmount))
}

export function buildDebtOverview(debts: any[], from: Date, to: Date): DebtOverview {
  const borrowed = debts.filter(debt => debt.direction === 'BORROWED')
  const active = borrowed.filter(debt => debt.isActive && Number(debt.remaining) > 0)
  const summaries = active.map(debt => summarizeLoan(debt))
  const inPeriod = (date: Date) => date >= from && date < to
  const monthly = (debt: any) => {
    const schedule = resolveLoanSchedule(debt)
    if (schedule.length) return schedule.filter(item => item.dueDate >= from && item.dueDate < to).reduce((subtotal, item) => subtotal + item.amount, 0)
    if (debt.isRecurring && debt.paymentAmount) return Math.min(Number(debt.paymentAmount), Number(debt.remaining))
    return 0
  }
  const total = (value: (debt: any, index: number) => number) => money(active.reduce((sum, debt, index) => sum + value(debt, index), 0))

  return {
    activeCount: active.length,
    principalOutstanding: total((debt, index) => summaries[index].principalOutstanding * ownRatio(debt)),
    monthlyPayments: total(debt => monthly(debt) * ownRatio(debt)),
    principalReduced: money(borrowed.reduce((sum, debt) => sum + ownRatio(debt) * (debt.payments || [])
      .filter((payment: any) => inPeriod(new Date(payment.paidDate)))
      .reduce((total: number, payment: any) => total + Number(payment.principalAmount ?? payment.amount), 0), 0)),
    scheduledFutureInterest: total((debt, index) => summaries[index].futureInterest * ownRatio(debt)),
    scheduledFuturePayable: total((debt, index) => summaries[index].futurePayable * ownRatio(debt)),
    forOthers: {
      count: active.filter(debt => ownRatio(debt) < 1).length,
      principalOutstanding: total((debt, index) => summaries[index].principalOutstanding * (1 - ownRatio(debt))),
      monthlyPayments: total(debt => monthly(debt) * (1 - ownRatio(debt))),
    },
  }
}
