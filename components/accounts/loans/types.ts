import type { CoverSource } from '../CoverFields'
import type { Account } from '../BankAccountsPanel'

export type DebtPayment = { id: string; amount: number; principalAmount?: number | null; interestAmount?: number | null; installmentNumber?: number | null; paidDate: string; accountId?: string | null }
export type Installment = { number?: number; dueDate: string; amount: number; principal?: number; interest?: number }
export type Debt = {
  id: string; name: string; direction: 'BORROWED' | 'LENT'; type: 'PERSONAL' | 'LOAN' | 'CREDIT_LINE' | 'PAY_LATER'
  amount: number; remaining: number; interestRate: number; isRecurring: boolean; paymentDate?: number | null; paymentAmount?: number | null
  totalInstallments?: number | null; startDate?: string | null; totalRepaymentAmount?: number | null; totalInterestAmount?: number | null
  installmentSchedule?: Installment[] | null; deadline?: string | null; priority: 'LOW' | 'MEDIUM' | 'HIGH'; description?: string | null
  isActive: boolean; payments: DebtPayment[]
} & CoverSource

export type { Account }
export const typeLabels: Record<Debt['type'], string> = { PERSONAL: 'Personal debt', LOAN: 'Loan / EMI', CREDIT_LINE: 'Credit line', PAY_LATER: 'Pay later' }
// Local calendar date; toISOString would give yesterday during early mornings in India.
export const today = () => new Date().toLocaleDateString('en-CA')
export const shortDate = (value: string | Date) => new Date(value).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
