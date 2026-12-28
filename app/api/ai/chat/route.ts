import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { decryptProviderKey } from '@/lib/ai-key-vault'
import { prisma } from '@/lib/prisma'
import { now } from '@/lib/clock'
import { loadCovered, loadObligations, OVERDUE_LOOKBACK_MONTHS, type Obligation } from '@/lib/obligations'
import { incomeDate } from '@/lib/income'
import { dateKey } from '@/lib/planning'

export const runtime = 'nodejs'

type ChatMessage = { role: 'user' | 'model'; text: string }
const requestTimes = new Map<string, number[]>()

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = session.user.id
  const times = (requestTimes.get(userId) ?? []).filter(time => Date.now() - time < 60_000)
  if (times.length >= 12) return NextResponse.json({ error: 'Please wait a moment before asking again.' }, { status: 429 })
  times.push(Date.now())
  requestTimes.set(userId, times)

  let body: { message?: unknown; conversationId?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!message || message.length > 1800) return NextResponse.json({ error: 'Write a message under 1,800 characters.' }, { status: 400 })
  const config = await prisma.aiProviderConfig.findUnique({ where: { userId } })
  if (!config) return NextResponse.json({ error: 'Add a Gemini API key in Settings to start your private chat.' }, { status: 409 })
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : ''
  if (!conversationId) return NextResponse.json({ error: 'Start or choose a chat first.' }, { status: 400 })
  const conversation = await prisma.aiConversation.findFirst({ where: { id: conversationId, userId }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 8 } } })
  if (!conversation) return NextResponse.json({ error: 'Chat not found. Start a new chat and try again.' }, { status: 404 })
  const history: ChatMessage[] = conversation.messages.reverse().map(item => ({ role: item.role as ChatMessage['role'], text: item.text }))

  let apiKey: string
  try { apiKey = decryptProviderKey(config.encryptedApiKey) } catch {
    return NextResponse.json({ error: 'Your saved key could not be decrypted. Save it again in Settings.' }, { status: 503 })
  }

  const current = now()
  const coverNote = (item: Obligation) => item.cover ? { person: item.cover.by, theirShare: item.cover.share, received: item.cover.received, stillToReceive: item.cover.outstanding, countedInUserTotals: item.cover.mode === 'UNTIL_RECEIVED' } : null
  const monthStart = new Date(current.getFullYear(), current.getMonth(), 1)
  const nextMonth = new Date(current.getFullYear(), current.getMonth() + 1, 1)
  const monthAfterNext = new Date(current.getFullYear(), current.getMonth() + 2, 1)
  const lookback = new Date(current.getFullYear(), current.getMonth() - OVERDUE_LOOKBACK_MONTHS, 1)
  const activityStart = new Date(current.getFullYear(), current.getMonth() - 2, 1)
  const [user, accounts, incomes, goals, debts, cards, obligations, recentActivity] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { currency: true, cashBuffer: true, paymentPlanningMode: true, monthlyExtraDebtBudget: true } }),
    prisma.account.findMany({ where: { userId, isActive: true }, select: { name: true, type: true, balance: true } }),
    prisma.incomeSource.findMany({ where: { userId, isActive: true }, include: { occurrences: true } }),
    prisma.savingsGoal.findMany({ where: { userId, isActive: true }, select: { name: true, targetAmount: true, currentAmount: true, monthlyContribution: true, targetDate: true } }),
    prisma.debt.findMany({
      where: { userId, isActive: true },
      select: {
        name: true, direction: true, type: true, amount: true, remaining: true, paymentAmount: true, paymentDate: true, isRecurring: true, interestRate: true, priority: true,
        totalInstallments: true, totalRepaymentAmount: true, totalInterestAmount: true, installmentSchedule: true, startDate: true, deadline: true, description: true,
        payments: { orderBy: { paidDate: 'desc' }, take: 24, select: { amount: true, principalAmount: true, interestAmount: true, installmentNumber: true, scheduledDueDate: true, paidDate: true } },
      },
    }),
    prisma.creditCard.findMany({
      where: { userId, isActive: true },
      select: {
        id: true, name: true, bank: true, type: true, totalLimit: true, usedLimit: true, dueAmount: true, minimumDue: true, paymentPriority: true, expectedDue: true, billDueDate: true, dueDate: true, statementDate: true,
        bills: { orderBy: { dueDate: 'desc' }, take: 12, select: { statementDate: true, dueDate: true, statementAmount: true, minimumDue: true, paidAmount: true, paidAt: true, payments: { orderBy: { paidDate: 'desc' }, take: 12, select: { amount: true, paidDate: true } } } },
      },
    }),
    loadObligations(prisma, userId, { from: lookback, to: new Date(monthAfterNext.getTime() - 1), now: current }),
    prisma.transaction.findMany({
      where: { userId, date: { gte: activityStart, lt: nextMonth } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 200,
      select: { type: true, category: true, name: true, amount: true, date: true, account: { select: { name: true } }, creditCard: { select: { name: true } } },
    }),
  ])

  const today = new Date(current.getFullYear(), current.getMonth(), current.getDate())
  const incomeForecast = [monthStart, nextMonth].map(start => {
    const entries = incomes.flatMap(source => {
      if (source.frequency !== 'MONTHLY' || (!source.payday && source.paydayRule !== 'LAST_WORKING_DAY')) return []
      const date = incomeDate(start.getFullYear(), start.getMonth(), source)
      if (!date) return []
      const occurrence = source.occurrences.find(item => dateKey(new Date(item.expectedDate)) === dateKey(date))
      const state = occurrence?.status === 'RECEIVED' ? 'RECEIVED' : occurrence?.status === 'SKIPPED' ? 'SKIPPED' : date < today && start.getTime() === monthStart.getTime() ? 'UNCONFIRMED_PAST' : 'EXPECTED'
      return [{ source: source.name, date: dateKey(date), expectedAmount: Number(occurrence?.expectedAmount ?? source.expectedInHand), actualAmount: occurrence?.actualAmount == null ? null : Number(occurrence.actualAmount), state }]
    })
    const expectedNotReceived = entries.filter(entry => entry.state === 'EXPECTED').reduce((sum, entry) => sum + entry.expectedAmount, 0)
    const confirmedReceived = entries.filter(entry => entry.state === 'RECEIVED').reduce((sum, entry) => sum + Number(entry.actualAmount ?? entry.expectedAmount), 0)
    return { month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`, expectedNotReceived, confirmedReceived, entries }
  })
  const expectedIncome = incomeForecast[0].expectedNotReceived
  const upcomingObligations = obligations.filter(item => item.status !== 'PAID')
  const required = upcomingObligations.reduce((sum, item) => sum + item.reservedAmount, 0)
  const optional = upcomingObligations.filter(item => !item.isRequired).reduce((sum, item) => sum + item.amount - (item.cover?.share ?? 0), 0)
  const savingsAllocation = goals.reduce((sum, goal) => sum + Math.min(Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount)), Number(goal.monthlyContribution)), 0)
  const balance = accounts.reduce((sum, account) => sum + Number(account.balance), 0)
  const safeToSpendEstimate = balance + expectedIncome - required - savingsAllocation - Number(user.cashBuffer)
  const covered = await loadCovered(prisma, userId, current)
  const monthlyCommitments = [monthStart, nextMonth].map(start => {
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1)
    const monthItems = obligations.filter(item => item.dueDate >= start && item.dueDate < end)
    const unpaid = monthItems.filter(item => item.status !== 'PAID')
    const nonCardRequired = unpaid.filter(item => item.sourceType !== 'CARD').reduce((sum, item) => sum + item.reservedAmount, 0)
    const cardFullAmounts = unpaid.filter(item => item.sourceType === 'CARD').reduce((sum, item) => sum + item.amount, 0)
    const cardMinimumsKnown = unpaid.filter(item => item.sourceType === 'CARD' && item.reserves === 'MINIMUM').reduce((sum, item) => sum + item.reservedAmount, 0)
    const cardMinimumsMissing = unpaid.filter(item => item.sourceType === 'CARD' && item.reserves !== 'MINIMUM').map(item => item.name)
    const minimumScenarioKnownSubtotal = nonCardRequired + cardMinimumsKnown
    const optionalAmount = unpaid.filter(item => !item.isRequired).reduce((sum, item) => sum + item.amount - (item.cover?.share ?? 0), 0)
    return {
      month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`,
      unpaidRequiredNonCard: nonCardRequired,
      unpaidCardFullAmounts: cardFullAmounts,
      unpaidRequiredFullScheduled: nonCardRequired + cardFullAmounts,
      unpaidOptionalAmount: optionalAmount,
      recordedCardMinimums: cardMinimumsKnown,
      cardMinimumMissingFor: Array.from(new Set(cardMinimumsMissing)),
      minimumPaymentScenarioKnownSubtotal: minimumScenarioKnownSubtotal,
      minimumPaymentScenarioExactTotal: cardMinimumsMissing.length === 0 ? minimumScenarioKnownSubtotal : null,
      minimumPaymentScenarioIsComplete: cardMinimumsMissing.length === 0,
      unpaidRequiredCount: unpaid.filter(item => item.isRequired).length,
      paidAmount: monthItems.filter(item => item.status === 'PAID').reduce((sum, item) => sum + Number(item.paidAmount ?? item.amount), 0),
      items: monthItems.map(item => ({ name: item.name, kind: item.sourceType, dueDate: dateKey(item.dueDate), amount: item.amount, required: item.isRequired, reserveAmount: item.reservedAmount, reserveRule: item.reserves, status: item.status, paidDate: item.paidAt ? dateKey(item.paidAt) : null, paidAmount: item.paidAmount ?? null, paidBackBy: coverNote(item) })),
    }
  })
  const cardDetails = cards.map(card => ({
    name: card.name,
    provider: card.bank,
    kind: card.type,
    creditLimit: Number(card.totalLimit),
    used: Number(card.usedLimit),
    available: Number(card.totalLimit) - Number(card.usedLimit),
    currentStatementDue: Number(card.dueAmount),
    currentMinimumDue: Number(card.minimumDue),
    currentMinimumDueStatus: Number(card.dueAmount) <= 0 ? 'NO_CURRENT_STATEMENT_AMOUNT_ENTERED' : Number(card.minimumDue) > 0 ? 'RECORDED' : 'NOT_ENTERED',
    payoffPriority: card.paymentPriority,
    expectedDue: card.expectedDue == null ? null : Number(card.expectedDue),
    statementDay: card.statementDate,
    dueDay: card.dueDate,
    currentBillDueDate: card.billDueDate ? dateKey(card.billDueDate) : null,
    statementHistory: card.bills.map(bill => ({ statementDate: bill.statementDate ? dateKey(bill.statementDate) : null, dueDate: dateKey(bill.dueDate), statementAmount: Number(bill.statementAmount), minimumDue: Number(bill.minimumDue), paidAmount: Number(bill.paidAmount), paidDate: bill.paidAt ? dateKey(bill.paidAt) : null, payments: bill.payments.map(payment => ({ amount: Number(payment.amount), date: dateKey(payment.paidDate) })) })),
  }))
  const recordedExpenseTotals = new Map<string, number>()
  for (const transaction of recentActivity) if (transaction.type === 'EXPENSE' && transaction.category) {
    const key = `${dateKey(transaction.date).slice(0, 7)}:${transaction.category}`
    recordedExpenseTotals.set(key, (recordedExpenseTotals.get(key) ?? 0) + Number(transaction.amount))
  }
  const context = {
    asOf: current.toISOString(),
    currentMonth: `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`,
    nextMonth: `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`,
    currency: user.currency,
    trackingNote: 'Daily spending may be only partly itemized. Current account balances already include recorded activity and any manual balance adjustments. Do not subtract past recorded expenses from current balances again.',
    plan: { currentBalances: balance, expectedIncomeNotYetReceivedThisMonth: expectedIncome, unpaidRequiredPaymentsThisMonth: required, optionalPaymentsNotIncludedInSafeToSpend: optional, monthlySavingsAllocations: savingsAllocation, safetyBuffer: Number(user.cashBuffer), safeToSpendEstimate, paymentPlanningMode: user.paymentPlanningMode, monthlyExtraDebtBudget: Number(user.monthlyExtraDebtBudget) },
    accounts: accounts.map(account => ({ name: account.name, type: account.type, balance: Number(account.balance) })),
    monthlyCommitments,
    income: {
      scheduled: incomes.map(source => ({ name: source.name, type: source.type, frequency: source.frequency, expectedInHand: Number(source.expectedInHand), usualDeductions: Number(source.defaultDeductions), payday: source.payday, paydayRule: source.paydayRule })),
      forecast: incomeForecast,
      forecastCoverageNote: 'Forecast entries are generated for monthly payday rules. Weekly and one-time sources are listed above but are not projected into dated totals by Spendwise.',
    },
    cards: cardDetails,
    debts: debts.map(debt => ({ name: debt.name, direction: debt.direction, type: debt.type, originalAmount: Number(debt.amount), remaining: Number(debt.remaining), scheduledPayment: debt.paymentAmount == null ? null : Number(debt.paymentAmount), dueDay: debt.paymentDate, hasRecurringSchedule: debt.isRecurring, payoffPriority: debt.priority, totalInstallments: debt.totalInstallments, totalRepaymentAmount: debt.totalRepaymentAmount == null ? null : Number(debt.totalRepaymentAmount), totalInterestAmount: debt.totalInterestAmount == null ? null : Number(debt.totalInterestAmount), annualRatePercent: debt.interestRate == null ? null : Number(debt.interestRate), deadline: debt.deadline ? dateKey(debt.deadline) : null, description: debt.description, installmentSchedule: debt.installmentSchedule, recentPayments: debt.payments.map(payment => ({ amount: Number(payment.amount), principal: payment.principalAmount == null ? null : Number(payment.principalAmount), interest: payment.interestAmount == null ? null : Number(payment.interestAmount), installment: payment.installmentNumber, scheduledDate: payment.scheduledDueDate ? dateKey(payment.scheduledDueDate) : null, paidDate: dateKey(payment.paidDate) })) })),
    savingsGoals: goals.map(goal => ({ name: goal.name, target: Number(goal.targetAmount), saved: Number(goal.currentAmount), monthlyContribution: Number(goal.monthlyContribution), targetDate: goal.targetDate?.toISOString().slice(0, 10) ?? null })),
    recentActivity: recentActivity.map(item => ({ type: item.type, category: item.category, name: item.name, amount: Number(item.amount), date: dateKey(item.date), account: item.account?.name ?? null, card: item.creditCard?.name ?? null })),
    recordedExpenseTotalsByMonthAndCategory: Array.from(recordedExpenseTotals.entries()).map(([key, amount]) => ({ month: key.slice(0, 7), category: key.slice(8), amount })),
    openDueItems: upcomingObligations.slice(0, 100).map(item => ({ name: item.name, type: item.sourceType, dueDate: dateKey(item.dueDate), fullAmount: item.amount, plannedAmount: item.reservedAmount, reserveRule: item.reserves, required: item.isRequired, status: item.status, paidBackBy: coverNote(item) })),
    othersOwe: covered.filter(item => item.cover.outstanding > 0 && (item.status === 'PAID' || item.dueDate <= current)).map(item => ({ person: item.cover.by, name: item.name, dueDate: dateKey(item.dueDate), owes: item.cover.outstanding, lenderAlreadyPaid: item.status === 'PAID' })),
  }

  const systemInstruction = `You are Spendwise's plain-language finance helper. Use the complete saved-data snapshot and recent chat only. Never invent a value or say something is absent when the relevant section contains it. Explain dates and amounts in the user's currency. Distinguish recorded statement dues from estimates and from monthly loan installments.

For credit cards, use monthlyCommitments.items.reserveRule and cards.currentMinimumDueStatus. A card reserveRule of MINIMUM means the saved due date is planned at the recorded minimum, while amount is the full statement amount. FULL means the minimum was not available to the planner; inspect cards and say exactly which minimum is missing. Never treat a loan EMI as a card minimum. paidBackBy marks a loan or bill in the user's name that another person pays back: the lender still expects it from the user, countedInUserTotals says whether their share is in the user's totals, and othersOwe lists what they owe now. That money is not income. If a requested total cannot be exact, show the known subtotal and list the missing values. Do not claim no minimum exists merely because it was not entered. Explain the saved plan.paymentPlanningMode and plan.monthlyExtraDebtBudget when relevant. Use each debt/card payoffPriority when explaining priority-based payoff; do not say an extra-payoff budget guarantees the lender's interest calculation. monthlyCommitments contains the selected month only; list openDueItems separately as overdue/carry-in and do not silently drop them from an overall amount the user asks to fund.

Answer in a calm, practical, easy-to-scan way. Start with a direct answer in at most two short sentences. For multi-part answers, use small headings and short bullets; put totals and due dates first, then one compact calculation, then one useful next step. Aim for 120 words or less, using up to 220 only when a breakdown is needed. Use ₹ with Indian digit grouping for INR. Avoid long reasoning dumps, repeated disclaimers, generic apologies, provider/model self-description, and formal advice boilerplate. Include estimates and uncertainty briefly. Do not repeat the whole snapshot. Daily expenses may be incomplete; current balances already include recorded activity, so do not subtract recent expenses twice. You are read-only and cannot change or schedule anything. Financial snapshot JSON: ${JSON.stringify(context)}`
  const contents = [...history, { role: 'user' as const, text: message }]

  let response: Response
  try {
    if (config.provider === 'OPENAI') {
      response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: config.model, instructions: systemInstruction, input: contents.map(item => ({ role: item.role === 'model' ? 'assistant' : item.role, content: item.text })), max_output_tokens: 1200, store: false }),
        signal: AbortSignal.timeout(30_000),
        cache: 'no-store',
      })
    } else if (config.provider === 'GEMINI') {
      response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey, 'Api-Revision': '2026-05-20' },
        body: JSON.stringify({
          model: config.model,
          system_instruction: systemInstruction,
          store: false,
          input: contents.map(item => ({ type: item.role === 'user' ? 'user_input' : 'model_output', content: [{ type: 'text', text: item.text }] })),
          generation_config: { max_output_tokens: 1200, temperature: 0.3 },
        }),
        signal: AbortSignal.timeout(30_000),
        cache: 'no-store',
      })
    } else {
      return NextResponse.json({ error: 'This provider is not supported. Choose Gemini or OpenAI in Settings.' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Your AI provider could not be reached. Check your connection and try again.' }, { status: 502 })
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) return NextResponse.json({ error: 'Your provider rejected this key. Check it in Settings.' }, { status: 502 })
    if (response.status === 429) return NextResponse.json({ error: 'Your provider rate limit was reached. Please try again shortly.' }, { status: 429 })
    return NextResponse.json({ error: 'Your provider could not answer this request. Check the key and model in Settings.' }, { status: 502 })
  }
  const data = await response.json()
  const text = config.provider === 'OPENAI'
    ? data?.output?.flatMap((item: { type?: string; content?: { type?: string; text?: string }[] }) => item.type === 'message' ? item.content?.filter(part => part.type === 'output_text').map(part => part.text ?? '') ?? [] : []).join('').trim()
    : data?.steps?.flatMap((step: { type?: string; content?: { type?: string; text?: string }[] }) => step.type === 'model_output' ? step.content?.filter(part => part.type === 'text').map(part => part.text ?? '') ?? [] : []).join('').trim()
  if (!text) return NextResponse.json({ error: 'Your provider returned an empty answer. Try asking a more specific question.' }, { status: 502 })
  await prisma.$transaction([
    prisma.aiChatMessage.create({ data: { conversationId, role: 'user', text: message } }),
    prisma.aiChatMessage.create({ data: { conversationId, role: 'model', text } }),
    prisma.aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
  ])
  return NextResponse.json({ answer: text, asOf: context.asOf, warning: 'Guidance based on the financial data currently saved in Spendwise. It may not include unrecorded daily spending.' })
}
