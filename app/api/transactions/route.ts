import { NextRequest, NextResponse } from 'next/server'
import { getRequestUserId } from '@/lib/request-auth'
import { prisma, toJson } from '@/lib/prisma'
import { z } from 'zod'
import { EXPENSE_CATEGORIES } from '@/lib/expenses'
import { changeCardExpenseUsage } from '@/lib/expense-balance'

const expenseSchema = z.object({
  name: z.string().trim().min(1).max(80),
  amount: z.number().finite().positive().max(999999999999),
  category: z.enum(EXPENSE_CATEGORIES.map(item => item.id) as [typeof EXPENSE_CATEGORIES[number]['id'], ...typeof EXPENSE_CATEGORIES[number]['id'][]]),
  date: z.string().date(),
  accountId: z.string().nullable().optional(),
  creditCardId: z.string().nullable().optional(),
}).superRefine((value, context) => {
  if (value.accountId && value.creditCardId) context.addIssue({ code: 'custom', message: 'Choose one payment method' })
})

export async function GET(req: NextRequest) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const requestedLimit = Number(new URL(req.url).searchParams.get('limit') || 100)
  const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, Math.floor(requestedLimit))) : 100
  const url = new URL(req.url)
  const everyday = url.searchParams.get('scope') === 'everyday'
  const month = url.searchParams.get('month')
  const monthDate = month && /^\d{4}-\d{2}$/.test(month) ? new Date(`${month}-01T00:00:00.000Z`) : null
  const nextMonth = monthDate ? new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1)) : null
  const transactions = await prisma.transaction.findMany({
    where: { userId, ...(everyday ? { type: 'EXPENSE', category: { not: null } } : {}), ...(monthDate && nextMonth ? { date: { gte: monthDate, lt: nextMonth } } : {}) },
    include: {
      account: { select: { id: true, name: true } },
      toAccount: { select: { id: true, name: true } },
      creditCard: { select: { id: true, name: true, bank: true, type: true } },
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  })
  return NextResponse.json(toJson({ transactions, total: transactions.length }))
}

export async function POST(req: NextRequest) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const parsed = expenseSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Check the expense details' }, { status: 400 })
  const data = parsed.data
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId, isActive: true }, select: { id: true } })
    if (!account) return NextResponse.json({ error: 'Choose one of your active accounts' }, { status: 400 })
  }
  if (data.creditCardId) {
    const card = await prisma.creditCard.findFirst({ where: { id: data.creditCardId, userId, isActive: true }, select: { id: true } })
    if (!card) return NextResponse.json({ error: 'Choose one of your active cards' }, { status: 400 })
  }
  const transaction = await prisma.$transaction(async tx => {
    if (data.accountId) await tx.account.update({ where: { id: data.accountId }, data: { balance: { decrement: data.amount } } })
    if (data.creditCardId) await changeCardExpenseUsage(tx, userId, data.creditCardId, data.amount)
    return tx.transaction.create({ data: { userId, accountId: data.accountId || null, creditCardId: data.creditCardId || null, type: 'EXPENSE', category: data.category, amount: data.amount, name: data.name, date: new Date(`${data.date}T00:00:00.000Z`) } })
  })
  return NextResponse.json(toJson(transaction), { status: 201 })
}
