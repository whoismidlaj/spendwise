import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma, toJson } from '@/lib/prisma'
import { now as currentTime } from '@/lib/clock'
import { dateKey, monthDate, monthsInRange } from '@/lib/planning'
import { incomeDate } from '@/lib/income'
import type { Cover } from '@/lib/cover'
import { loadCovered, loadObligations, OVERDUE_LOOKBACK_MONTHS } from '@/lib/obligations'
import { buildDebtOverview } from '@/lib/debt-overview'

type FlowItem = {
  id: string
  date: Date
  name: string
  kind: 'INCOME' | 'PAYMENT'
  source: string
  amount: number
  reservedAmount: number
  plannedExtraAmount?: number
  isEssential: boolean
  status: 'EXPECTED' | 'RECEIVED' | 'PAID' | 'OVERDUE'
  accountName?: string
  reserves?: 'FULL' | 'MINIMUM' | 'NONE'
  sourceType?: string
  sourceId?: string
  occurrenceId?: string
  priority?: 'LOW' | 'MEDIUM' | 'HIGH'
  interestRate?: number
  remainingBalance?: number
  cover?: Cover
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const now = currentTime()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const period = new URL(req.url).searchParams.get('period') === 'next' ? 'next' : 'month'
  const start = period === 'next' ? nextMonthStart : monthStart
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999)
  const endExclusive = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  const generationStart = monthStart
  const lookbackStart = new Date(now.getFullYear(), now.getMonth() - OVERDUE_LOOKBACK_MONTHS, 1)
  const months = monthsInRange(generationStart, end)
  const [user, accounts, incomeSources, savingsGoals, debts, cards] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, select: { cashBuffer: true, paymentPlanningMode: true, monthlyExtraDebtBudget: true } }),
    prisma.account.findMany({ where: { userId: session.user.id, isActive: true }, select: { id: true, name: true, balance: true } }),
    prisma.incomeSource.findMany({ where: { userId: session.user.id, isActive: true }, include: { account: { select: { name: true } }, occurrences: true } }),
    prisma.savingsGoal.findMany({ where: { userId: session.user.id, isActive: true }, select: { targetAmount: true, currentAmount: true, monthlyContribution: true } }),
    prisma.debt.findMany({ where: { userId: session.user.id, direction: 'BORROWED' }, include: { payments: true } }),
    prisma.creditCard.findMany({ where: { userId: session.user.id, isActive: true }, select: { id: true, paymentPriority: true, usedLimit: true } }),
  ])
  const items: FlowItem[] = []
  const unconfirmedIncome: { sourceId: string; name: string; date: Date; amount: number }[] = []
  for (const income of incomeSources) {
    if (income.frequency !== 'MONTHLY' || (!income.payday && income.paydayRule !== 'LAST_WORKING_DAY')) continue
    for (const { year, month } of months) {
      const date = incomeDate(year, month, income)!
      if (date < generationStart || date > end) continue
      const occurrence = income.occurrences.find(item => dateKey(new Date(item.expectedDate)) === dateKey(date))
      if (occurrence?.status === 'SKIPPED') continue
      // The actual receipt is already in the live account balance. Only an
      // unpaid expected income belongs in the forward cash-flow projection.
      if (occurrence?.status === 'RECEIVED') continue
      // A passed payday that nobody confirmed may already be in the bank balance, so it is not forecast.
      if ((!occurrence || occurrence.status === 'EXPECTED') && date < todayStart) { unconfirmedIncome.push({ sourceId: income.id, name: income.name, date, amount: Number(income.expectedInHand) }); continue }
      items.push({ id: `income-${income.id}-${dateKey(date)}`, date, name: income.name, kind: 'INCOME', source: income.type, amount: Number(occurrence?.expectedAmount ?? income.expectedInHand), reservedAmount: 0, isEssential: true, status: 'EXPECTED', accountName: income.account?.name })
    }
  }
  // Payments come from the shared obligation service; paid ones are already in bank balances.
  const obligations = await loadObligations(prisma, session.user.id, { from: lookbackStart, to: end, now })
  const debtById = new Map(debts.map(debt => [debt.id, debt]))
  const cardById = new Map(cards.map(card => [card.id, card]))
  for (const obligation of obligations) {
    if (obligation.status === 'PAID') continue
    items.push({
      id: obligation.key, date: obligation.dueDate, name: obligation.name, kind: 'PAYMENT',
      source: obligation.sourceType === 'RECURRING' ? obligation.category : obligation.sourceType === 'CARD' ? obligation.category : 'DEBT',
      amount: obligation.amount, reservedAmount: obligation.reservedAmount, reserves: obligation.reserves, isEssential: obligation.isRequired,
      status: obligation.status === 'OVERDUE' ? 'OVERDUE' : 'EXPECTED', accountName: obligation.accountName,
      cover: obligation.cover, sourceType: obligation.sourceType, sourceId: obligation.sourceId, occurrenceId: obligation.occurrenceId,
      priority: obligation.sourceType === 'CARD' ? cardById.get(obligation.sourceId)?.paymentPriority : debtById.get(obligation.sourceId)?.priority,
      interestRate: obligation.sourceType === 'CARD' ? 0 : Number(debtById.get(obligation.sourceId)?.interestRate ?? 0),
      remainingBalance: obligation.sourceType === 'CARD' ? Number(cardById.get(obligation.sourceId)?.usedLimit ?? 0) : Number(debtById.get(obligation.sourceId)?.remaining ?? 0),
    })
  }
  const planningMode = user.paymentPlanningMode
  // Read before full-dues mode overwrites the reserve rule, or every card would look like it lacks a minimum.
  const minimumDueMissing = items.filter(item => item.kind === 'PAYMENT' && item.sourceType === 'CARD' && item.status !== 'PAID' && item.reserves !== 'MINIMUM').map(item => item.name)
  if (planningMode === 'FULL_CARD_DUES') {
    for (const item of items) if (item.kind === 'PAYMENT' && item.sourceType === 'CARD') { item.reservedAmount = item.amount; item.reserves = 'FULL' }
  }
  const priorityAllocations: { name: string; amount: number; priority: string; interestRate: number }[] = []
  let extraDebtRequested = planningMode === 'PRIORITY_PAYOFF' ? Number(user.monthlyExtraDebtBudget) : 0
  let extraDebtAllocated = 0
  if (planningMode === 'PRIORITY_PAYOFF' && extraDebtRequested > 0) {
    const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 }
    // Extra payoff money is the user's own, so it never goes to a loan someone else covers.
    const candidates = items.filter(item => item.kind === 'PAYMENT' && !item.cover && item.status !== 'PAID' && (item.sourceType === 'CARD' || item.sourceType === 'LOAN' || item.sourceType === 'DEBT'))
      .sort((a, b) => priorityRank[a.priority ?? 'MEDIUM'] - priorityRank[b.priority ?? 'MEDIUM'] || (b.interestRate ?? 0) - (a.interestRate ?? 0) || (a.remainingBalance ?? 0) - (b.remainingBalance ?? 0) || a.date.getTime() - b.date.getTime())
    let remaining = Math.round(extraDebtRequested * 100)
    for (const item of candidates) {
      if (item.date < start || item.date >= endExclusive || remaining <= 0) continue
      const cap = Math.max(0, Math.round((item.remainingBalance ?? item.amount) * 100) - Math.round(item.reservedAmount * 100))
      const extra = Math.min(cap, remaining)
      if (!extra) continue
      item.plannedExtraAmount = extra / 100
      item.reservedAmount += item.plannedExtraAmount
      remaining -= extra
      extraDebtAllocated += item.plannedExtraAmount
      priorityAllocations.push({ name: item.name, amount: item.plannedExtraAmount, priority: item.priority ?? 'MEDIUM', interestRate: item.interestRate ?? 0 })
    }
  }
  items.sort((a, b) => a.date.getTime() - b.date.getTime() || (a.kind === 'PAYMENT' ? -1 : 1))
  const selectedItems = period === 'next' ? items.filter(item => item.date >= start) : items
  const carryItems = period === 'next' ? items.filter(item => item.date < start) : []
  const bankBalance = accounts.reduce((total, account) => total + Number(account.balance), 0)
  const openingBalance = bankBalance
    + carryItems.filter(item => item.kind === 'INCOME').reduce((total, item) => total + item.amount, 0)
    - carryItems.filter(item => item.kind === 'PAYMENT').reduce((total, item) => total + item.reservedAmount, 0)
  const expectedIncome = selectedItems.filter(item => item.kind === 'INCOME' && item.status === 'EXPECTED').reduce((total, item) => total + item.amount, 0)
  const receivedIncome = incomeSources.flatMap(source => source.occurrences)
    .filter(item => item.status === 'RECEIVED' && item.receivedAt && item.receivedAt >= start && item.receivedAt < endExclusive)
    .reduce((total, item) => total + Number(item.actualAmount || 0), 0)
  // Optional items reserve nothing, unless someone has already sent money for them.
  const requiredPayments = selectedItems.filter(item => item.kind === 'PAYMENT').reduce((total, item) => total + item.reservedAmount, 0)
  const optionalPayments = selectedItems.filter(item => item.kind === 'PAYMENT' && !item.isEssential).reduce((total, item) => total + item.amount - (item.cover?.share ?? 0), 0)
  const plannedSavings = savingsGoals.reduce((total, goal) => {
    const remaining = Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount))
    return total + Math.min(remaining, Number(goal.monthlyContribution))
  }, 0)
  const debtOverview = buildDebtOverview(debts, start, endExclusive)
  const cashBuffer = Number(user.cashBuffer)
  const covered = await loadCovered(prisma, session.user.id, now)
  // Already in the bank, but meant for payments due after this period.
  const heldForOthers = covered.filter(item => item.status !== 'PAID' && item.dueDate > end).reduce((total, item) => total + Math.min(item.cover.received, item.cover.share), 0)
  const expectedFromOthers = covered.filter(item => item.dueDate <= end).reduce((total, item) => total + item.cover.outstanding, 0)
  let running = openingBalance - heldForOthers
  let lowest = running
  const timeline = selectedItems.map(item => {
    running += item.kind === 'INCOME' ? item.amount : -item.reservedAmount
    lowest = Math.min(lowest, running)
    return { ...item, projectedBalance: running }
  })
  return NextResponse.json(toJson({
    accounts,
    setup: {
      hasAccount: accounts.length > 0,
      hasMonthlyIncome: incomeSources.some(income => income.frequency === 'MONTHLY' && (income.payday || income.paydayRule === 'LAST_WORKING_DAY')),
    },
    debtOverview,
    unconfirmedIncome,
    items: timeline,
    summary: { bankBalance, openingBalance, expectedIncome, receivedIncome, requiredPayments, optionalPayments, plannedSavings, cashBuffer, paymentPlanningMode: planningMode, monthlyExtraDebtBudget: Number(user.monthlyExtraDebtBudget), extraDebtRequested, extraDebtAllocated, priorityAllocations, minimumDueMissing, safeToSpend: openingBalance + expectedIncome - requiredPayments - plannedSavings - cashBuffer - heldForOthers, heldForOthers, expectedFromOthers, lowestProjectedBalance: lowest, shortfall: Math.max(0, cashBuffer - lowest) },
  }))
}
