import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { decryptProviderKey } from '@/lib/ai-key-vault'
import { prisma } from '@/lib/prisma'
import { now } from '@/lib/clock'
import { loadObligations, OVERDUE_LOOKBACK_MONTHS } from '@/lib/obligations'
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
  const monthStart = new Date(current.getFullYear(), current.getMonth(), 1)
  const nextMonth = new Date(current.getFullYear(), current.getMonth() + 1, 1)
  const lookback = new Date(current.getFullYear(), current.getMonth() - OVERDUE_LOOKBACK_MONTHS, 1)
  const [user, accounts, incomes, goals, debts, obligations] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { currency: true, cashBuffer: true } }),
    prisma.account.findMany({ where: { userId, isActive: true }, select: { name: true, type: true, balance: true } }),
    prisma.incomeSource.findMany({ where: { userId, isActive: true }, include: { occurrences: true } }),
    prisma.savingsGoal.findMany({ where: { userId, isActive: true }, select: { name: true, targetAmount: true, currentAmount: true, monthlyContribution: true, targetDate: true } }),
    prisma.debt.findMany({ where: { userId, direction: 'BORROWED', isActive: true }, select: { name: true, remaining: true, paymentAmount: true, paymentDate: true, isRecurring: true, interestRate: true } }),
    loadObligations(prisma, userId, { from: lookback, to: new Date(nextMonth.getTime() - 1), now: current }),
  ])

  const today = new Date(current.getFullYear(), current.getMonth(), current.getDate())
  const expectedIncome = incomes.reduce((sum, source) => {
    if (source.frequency !== 'MONTHLY' || (!source.payday && source.paydayRule !== 'LAST_WORKING_DAY')) return sum
    const date = incomeDate(current.getFullYear(), current.getMonth(), source)
    if (!date || date < today) return sum
    const occurrence = source.occurrences.find(item => dateKey(new Date(item.expectedDate)) === dateKey(date))
    if (occurrence?.status === 'SKIPPED' || occurrence?.status === 'RECEIVED') return sum
    return sum + Number(occurrence?.expectedAmount ?? source.expectedInHand)
  }, 0)
  const upcomingObligations = obligations.filter(item => item.status !== 'PAID')
  const required = upcomingObligations.filter(item => item.isRequired).reduce((sum, item) => sum + item.reservedAmount, 0)
  const optional = upcomingObligations.filter(item => !item.isRequired).reduce((sum, item) => sum + item.amount, 0)
  const savingsAllocation = goals.reduce((sum, goal) => sum + Math.min(Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount)), Number(goal.monthlyContribution)), 0)
  const balance = accounts.reduce((sum, account) => sum + Number(account.balance), 0)
  const safeToSpendEstimate = balance + expectedIncome - required - savingsAllocation - Number(user.cashBuffer)
  const context = {
    asOf: current.toISOString(),
    month: `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`,
    currency: user.currency,
    trackingNote: 'Daily expenses may not be itemized. Account balances are the user’s current reconciled starting point.',
    plan: { currentBalances: balance, expectedIncomeNotYetReceived: expectedIncome, unpaidRequiredPayments: required, optionalPaymentsNotIncludedInSafeToSpend: optional, monthlySavingsAllocations: savingsAllocation, safetyBuffer: Number(user.cashBuffer), safeToSpendEstimate },
    accounts: accounts.map(account => ({ name: account.name, type: account.type, balance: Number(account.balance) })),
    dueItems: upcomingObligations.slice(0, 30).map(item => ({ name: item.name, dueDate: item.dueDate.toISOString().slice(0, 10), amount: item.amount, reservedAmount: item.reservedAmount, required: item.isRequired, status: item.status, kind: item.sourceType })),
    debts: debts.map(debt => ({ name: debt.name, principalRemaining: Number(debt.remaining), scheduledPayment: debt.paymentAmount ? Number(debt.paymentAmount) : null, dueDay: debt.paymentDate, hasRecurringSchedule: debt.isRecurring, annualRatePercent: debt.interestRate ? Number(debt.interestRate) : null })),
    savingsGoals: goals.map(goal => ({ name: goal.name, target: Number(goal.targetAmount), saved: Number(goal.currentAmount), monthlyContribution: Number(goal.monthlyContribution), targetDate: goal.targetDate?.toISOString().slice(0, 10) ?? null })),
  }

  const systemInstruction = `You are Ask Spendwise, a careful finance explainer. Answer using only the supplied financial snapshot and conversation. State assumptions, distinguish confirmed from expected amounts, and say when data is missing. Daily spending may not be logged; never imply the snapshot knows unrecorded purchases. The safe-to-spend figure is an estimate based on current balances, expected income not yet received, unpaid required payments, planned savings and the cash buffer; optional payments are shown separately. Give a short answer first, then the calculation or reasoning and one useful next step. Do not claim to provide regulated financial, tax, legal, or investment advice. You are read-only: never claim to have changed or scheduled anything. Financial snapshot JSON: ${JSON.stringify(context)}`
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
