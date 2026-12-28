import type { PrismaClient, Prisma } from '@prisma/client'
import { paymentsByInstallment, resolveLoanSchedule } from './loan-schedule'
import { occurrenceKey, type Cover, type CoverMode } from './cover'
import { dateKey, monthDate, monthsInRange } from './planning'

export type ObligationSource = 'RECURRING' | 'LOAN' | 'DEBT' | 'CARD'
export type ObligationStatus = 'OVERDUE' | 'UPCOMING' | 'PAID'

export type Obligation = {
  key: string
  sourceType: ObligationSource
  sourceId: string
  // Occurrence identity: the due-date key, or the installment number for scheduled loans.
  occurrenceId: string
  installmentNumber?: number
  name: string
  category: string
  dueDate: Date
  amount: number
  principal?: number
  interest?: number
  // What the forecast sets aside; differs from amount for optional items and minimum-due cards.
  reservedAmount: number
  reserves: 'FULL' | 'MINIMUM' | 'NONE'
  isRequired: boolean
  status: ObligationStatus
  paidAt?: Date
  paidAmount?: number
  paymentAccountId?: string | null
  paymentId?: string
  // Amount of the latest payment, which is what undo reverses; a card bill can take several.
  paymentAmount?: number
  accountName?: string
  // Present when someone else pays all or part of this back.
  cover?: Cover
  actions: Array<'pay' | 'unpay'>
}

export type PaymentPlanningMode = 'MINIMUMS_ONLY' | 'FULL_CARD_DUES' | 'PRIORITY_PAYOFF'

// What the user still has to fund now: card bills follow the saved plan, and covered payments
// leave out the other person's share (or only what they have sent, in UNTIL_RECEIVED mode).
export function plannedPayment(item: Obligation, mode: string): number {
  if (item.cover && item.status !== 'PAID') return MONEY(item.amount - (item.cover.mode === 'EXCLUDE' ? item.cover.share : Math.min(item.cover.received, item.cover.share)))
  return item.sourceType === 'CARD' && item.status !== 'PAID' && mode !== 'FULL_CARD_DUES' ? item.reservedAmount : item.amount
}

export type ObligationInput = {
  plans: any[]
  debts: any[]
  cards: any[]
  cardBills: any[]
}

const MONEY = (value: unknown) => Math.round(Number(value) * 100) / 100
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
// Loan schedule dates are stored as UTC calendar dates; show them as local noon like other occurrences.
const localNoon = (date: Date) => new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12)

function applyCover(item: Obligation, source: any) {
  if (!source?.coveredBy) return
  if (source.coveredFrom && dateKey(item.dueDate) < new Date(source.coveredFrom).toISOString().slice(0, 10)) return
  const share = source.coveredAmount == null ? item.amount : Math.min(item.amount, MONEY(source.coveredAmount))
  const receipts = (source.reimbursements || []).filter((receipt: any) => receipt.occurrenceKey === occurrenceKey(item.occurrenceId))
    .map((receipt: any) => ({ id: receipt.id, amount: MONEY(receipt.amount), receivedDate: new Date(receipt.receivedDate), accountId: receipt.accountId }))
  const received = MONEY(receipts.reduce((sum: number, receipt: any) => sum + receipt.amount, 0))
  const mode: CoverMode = source.coverMode === 'UNTIL_RECEIVED' ? 'UNTIL_RECEIVED' : 'EXCLUDE'
  item.cover = { by: source.coveredBy, mode, share, received, outstanding: MONEY(Math.max(0, share - received)), receipts }
  if (item.status === 'PAID') return
  // Money they already sent is in the bank balance but belongs to the lender, so it stays reserved
  // until the payment is made. Dropping it on receipt would count the same money twice.
  if (!item.isRequired) item.reservedAmount = Math.min(item.amount, received)
  else if (mode === 'EXCLUDE') item.reservedAmount = Math.min(item.amount, MONEY(item.amount - share + received))
}

// Pure generator shared by the forecast and the monthly payments checklist.
export function buildObligations(input: ObligationInput, range: { from: Date; to: Date; now: Date }): Obligation[] {
  const { from, to, now } = range
  const today = startOfDay(now)
  const months = monthsInRange(from, to)
  const status = (date: Date): ObligationStatus => date < today ? 'OVERDUE' : 'UPCOMING'
  const items: Obligation[] = []

  for (const plan of input.plans) {
    if (plan.archivedAt) continue
    const paidByDate = new Map<string, any>()
    for (const occurrence of plan.payments) if (occurrence.paidAt) paidByDate.set(dateKey(new Date(occurrence.dueDate)), occurrence)
    for (const { year, month } of months) {
      const date = monthDate(year, month, plan.dueDay)
      if (date < from || date > to || dateKey(date) < dateKey(new Date(plan.startDate))) continue
      if (plan.endDate && dateKey(date) > dateKey(new Date(plan.endDate))) continue
      const paid = paidByDate.get(dateKey(date))
      if (!paid && !plan.isActive) continue
      const amount = MONEY(paid ? paid.amount : plan.amount)
      items.push({
        key: `RECURRING:${plan.id}:${dateKey(date)}`, sourceType: 'RECURRING', sourceId: plan.id, occurrenceId: dateKey(date),
        name: plan.name, category: plan.type, dueDate: date, amount,
        reservedAmount: plan.isEssential ? amount : 0, reserves: plan.isEssential ? 'FULL' : 'NONE', isRequired: plan.isEssential,
        status: paid ? 'PAID' : status(date), paidAt: paid?.paidAt ? new Date(paid.paidAt) : undefined, paidAmount: paid ? amount : undefined,
        paymentAccountId: paid?.accountId ?? undefined, paymentId: paid?.id, accountName: plan.account?.name,
        actions: [paid ? 'unpay' : 'pay'],
      })
    }
  }

  for (const debt of input.debts) {
    if (debt.direction !== 'BORROWED') continue
    const payments: any[] = (debt.payments || []).map((payment: any) => ({ ...payment, paidDate: new Date(payment.paidDate) }))
    const schedule = resolveLoanSchedule(debt)
    const category = debt.type === 'LOAN' ? 'LOAN' : 'DEBT'
    const sourceType: ObligationSource = debt.type === 'LOAN' || schedule.length ? 'LOAN' : 'DEBT'
    if (schedule.length) {
      const matched = paymentsByInstallment(schedule, payments)
      for (const installment of schedule) {
        const date = localNoon(installment.dueDate)
        if (date < from || date > to) continue
        const payment = matched.get(installment.number)
        if (!payment && !debt.isActive) continue
        items.push({
          key: `LOAN:${debt.id}:${installment.number}`, sourceType: 'LOAN', sourceId: debt.id, occurrenceId: String(installment.number), installmentNumber: installment.number,
          name: debt.name, category, dueDate: date, amount: payment ? MONEY(payment.amount) : installment.amount,
          principal: payment?.principalAmount != null ? MONEY(payment.principalAmount) : installment.principal,
          interest: payment?.interestAmount != null ? MONEY(payment.interestAmount) : installment.interest,
          reservedAmount: installment.amount, reserves: 'FULL', isRequired: true,
          status: payment ? 'PAID' : status(date), paidAt: payment?.paidDate, paidAmount: payment ? MONEY(payment.amount) : undefined,
          paymentAccountId: payment?.accountId ?? undefined, paymentId: payment?.id, actions: [payment ? 'unpay' : 'pay'],
        })
      }
    } else if (debt.isRecurring && debt.paymentDate && debt.paymentAmount) {
      for (const { year, month } of months) {
        const date = monthDate(year, month, debt.paymentDate)
        if (date < from || date > to) continue
        const payment = payments.find((item: any) => item.paidDate.getFullYear() === year && item.paidDate.getMonth() === month)
        if (!payment && !debt.isActive) continue
        const amount = payment ? MONEY(payment.amount) : Math.min(MONEY(debt.paymentAmount), MONEY(debt.remaining))
        items.push({
          key: `${sourceType}:${debt.id}:${dateKey(date)}`, sourceType, sourceId: debt.id, occurrenceId: dateKey(date),
          name: debt.name, category, dueDate: date, amount, reservedAmount: amount, reserves: 'FULL', isRequired: true,
          status: payment ? 'PAID' : status(date), paidAt: payment?.paidDate, paidAmount: payment ? amount : undefined,
          paymentAccountId: payment?.accountId ?? undefined, paymentId: payment?.id, actions: [payment ? 'unpay' : 'pay'],
        })
      }
    } else if (debt.deadline) {
      const date = new Date(debt.deadline)
      if (date > to) continue
      const settled = !debt.isActive || MONEY(debt.remaining) <= 0
      const last = [...payments].sort((a: any, b: any) => b.paidDate.getTime() - a.paidDate.getTime())[0]
      if (settled) {
        if (!last || date < from) continue
        const paidAmount = MONEY(payments.reduce((total: number, item: any) => total + Number(item.amount), 0))
        items.push({
          key: `DEBT:${debt.id}:deadline`, sourceType: 'DEBT', sourceId: debt.id, occurrenceId: 'deadline', name: debt.name, category, dueDate: date, amount: paidAmount,
          reservedAmount: 0, reserves: 'NONE', isRequired: true, status: 'PAID', paidAt: last.paidDate, paidAmount, paymentAccountId: last.accountId ?? undefined, paymentId: last.id, actions: ['unpay'],
        })
      } else {
        const amount = MONEY(debt.remaining)
        items.push({
          key: `DEBT:${debt.id}:deadline`, sourceType: 'DEBT', sourceId: debt.id, occurrenceId: 'deadline', name: debt.name, category, dueDate: date, amount,
          reservedAmount: amount, reserves: 'FULL', isRequired: true, status: status(date), actions: ['pay'],
        })
      }
    }
  }

  for (const card of input.cards) {
    const bills = input.cardBills.filter((bill: any) => bill.creditCardId === card.id)
    for (const bill of bills) {
      if (!bill.paidAt) continue
      const date = new Date(bill.dueDate)
      if (date < from || date > to) continue
      const last = [...(bill.payments || [])].sort((a: any, b: any) => new Date(b.paidDate).getTime() - new Date(a.paidDate).getTime())[0]
      items.push({
        key: `CARD:${card.id}:${dateKey(date)}`, sourceType: 'CARD', sourceId: card.id, occurrenceId: dateKey(date), name: `${card.bank} ${card.name}`,
        category: card.type === 'PAYLATER' ? 'PAY_LATER' : 'CARD', dueDate: date, amount: MONEY(bill.statementAmount), reservedAmount: 0, reserves: 'NONE', isRequired: true,
        status: 'PAID', paidAt: new Date(bill.paidAt), paidAmount: MONEY(bill.paidAmount), paymentAccountId: last?.accountId ?? undefined, paymentId: last?.id, paymentAmount: last ? MONEY(last.amount) : undefined, actions: last ? ['unpay'] : [],
      })
    }
    if (!card.isActive) continue
    const actualDue = Number(card.dueAmount)
    const estimatedDue = Number(card.expectedDue ?? card.usedLimit)
    const amount = MONEY(actualDue > 0 ? actualDue : estimatedDue)
    if (amount <= 0) continue
    const paidDates = new Set(bills.filter((bill: any) => bill.paidAt).map((bill: any) => dateKey(new Date(bill.dueDate))))
    const currentDueDate = monthDate(now.getFullYear(), now.getMonth(), card.dueDate)
    let date: Date = card.billDueDate ? new Date(card.billDueDate) : actualDue > 0 ? currentDueDate : (currentDueDate < today ? monthDate(now.getFullYear(), now.getMonth() + 1, card.dueDate) : currentDueDate)
    // A cycle already settled moves the remaining usage to the next statement.
    for (let guard = 0; paidDates.has(dateKey(date)) && guard < 12; guard++) date = monthDate(date.getFullYear(), date.getMonth() + 1, card.dueDate)
    if (date > to) continue
    const partial = bills.find((bill: any) => !bill.paidAt && Number(bill.paidAmount) > 0 && dateKey(new Date(bill.dueDate)) === dateKey(date))
    const last = [...(partial?.payments || [])].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
    const minimum = MONEY(card.minimumDue)
    // Paying the minimum brings it to zero, which is different from a minimum that was never entered.
    const minimumCovered = minimum === 0 && Number(partial?.minimumDue) > 0 && Number(partial.paidAmount) >= Number(partial.minimumDue)
    const minimumKnown = actualDue > 0 && (minimum > 0 || minimumCovered)
    items.push({
      key: `CARD:${card.id}:${dateKey(date)}`, sourceType: 'CARD', sourceId: card.id, occurrenceId: dateKey(date), name: `${card.bank} ${card.name}`,
      category: card.type === 'PAYLATER' ? 'PAY_LATER' : 'CARD', dueDate: date, amount,
      reservedAmount: minimumKnown ? minimum : amount, reserves: minimumKnown ? 'MINIMUM' : 'FULL', isRequired: true,
      status: status(date), paidAmount: partial ? MONEY(partial.paidAmount) : undefined, paymentAccountId: last?.accountId ?? undefined, paymentId: last?.id,
      paymentAmount: last ? MONEY(last.amount) : undefined, actions: last ? ['pay', 'unpay'] : ['pay'],
    })
  }
  const sources = new Map<string, any>([...input.plans, ...input.debts].map(source => [source.id, source]))
  for (const item of items) if (item.sourceType !== 'CARD' && item.occurrenceId !== 'deadline') applyCover(item, sources.get(item.sourceId))
  return items.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.name.localeCompare(b.name))
}

type Db = PrismaClient | Prisma.TransactionClient

async function loadInput(db: Db, userId: string): Promise<ObligationInput> {
  const [plans, debts, cards, cardBills] = await Promise.all([
    db.paymentPlan.findMany({ where: { userId }, include: { account: { select: { name: true } }, payments: true, reimbursements: true } }),
    db.debt.findMany({ where: { userId, direction: 'BORROWED' }, include: { payments: true, reimbursements: true } }),
    db.creditCard.findMany({ where: { userId } }),
    db.cardBill.findMany({ where: { creditCard: { userId } }, include: { payments: true } }),
  ])
  return { plans, debts, cards, cardBills }
}

export async function loadObligations(db: Db, userId: string, range: { from: Date; to: Date; now?: Date }): Promise<Obligation[]> {
  return buildObligations(await loadInput(db, userId), { ...range, now: range.now ?? new Date() })
}

export type CoveredObligation = Obligation & { cover: Cover }

// Every payment someone else covers: loan installments to the end of the loan, monthly items a year ahead.
export async function loadCovered(db: Db, userId: string, now: Date): Promise<CoveredObligation[]> {
  const input = await loadInput(db, userId)
  // Money owed for an archived payment does not disappear with it.
  const plans = input.plans.filter(plan => plan.coveredBy).map(plan => plan.archivedAt ? { ...plan, archivedAt: null, isActive: false } : plan)
  const debts = input.debts.filter(debt => debt.coveredBy)
  if (!plans.length && !debts.length) return []
  const from = new Date(Math.min(now.getTime(), ...[...plans, ...debts].map(source => source.coveredFrom ? new Date(source.coveredFrom).getTime() : now.getTime())))
  const start = new Date(from.getFullYear(), from.getMonth(), 1)
  const yearAhead = new Date(now.getFullYear() + 1, now.getMonth() + 1, 0, 23, 59, 59, 999)
  const isFixed = (debt: any) => resolveLoanSchedule(debt).length > 0
  return [
    ...buildObligations({ plans, debts: debts.filter(debt => !isFixed(debt)), cards: [], cardBills: [] }, { from: start, to: yearAhead, now }),
    ...buildObligations({ plans: [], debts: debts.filter(isFixed), cards: [], cardBills: [] }, { from: start, to: new Date(now.getFullYear() + 50, 0, 1), now }),
  ].filter((item): item is CoveredObligation => Boolean(item.cover))
}

// How far back unpaid obligations are carried forward as overdue.
export const OVERDUE_LOOKBACK_MONTHS = 3
