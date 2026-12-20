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

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const parsed = expenseSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Check the expense details' }, { status: 400 })
  const data = parsed.data
  const existing = await prisma.transaction.findFirst({ where: { id, userId, type: 'EXPENSE', category: { not: null } } })
  if (!existing) return NextResponse.json({ error: 'Expense not found' }, { status: 404 })
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId, isActive: true }, select: { id: true } })
    if (!account) return NextResponse.json({ error: 'Choose one of your active accounts' }, { status: 400 })
  }
  if (data.creditCardId) {
    const card = await prisma.creditCard.findFirst({ where: { id: data.creditCardId, userId, isActive: true }, select: { id: true } })
    if (!card) return NextResponse.json({ error: 'Choose one of your active cards' }, { status: 400 })
  }
  const transaction = await prisma.$transaction(async tx => {
    if (existing.accountId) await tx.account.update({ where: { id: existing.accountId }, data: { balance: { increment: existing.amount } } })
    if (existing.creditCardId) await changeCardExpenseUsage(tx, userId, existing.creditCardId, Number(existing.amount), true)
    if (data.accountId) await tx.account.update({ where: { id: data.accountId }, data: { balance: { decrement: data.amount } } })
    if (data.creditCardId) await changeCardExpenseUsage(tx, userId, data.creditCardId, data.amount)
    return tx.transaction.update({ where: { id }, data: { name: data.name, amount: data.amount, category: data.category, date: new Date(`${data.date}T00:00:00.000Z`), accountId: data.accountId || null, creditCardId: data.creditCardId || null } })
  })
  return NextResponse.json(toJson(transaction))
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getRequestUserId(_req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const existing = await prisma.transaction.findFirst({ where: { id, userId, type: 'EXPENSE', category: { not: null } } })
  if (!existing) return NextResponse.json({ error: 'Expense not found' }, { status: 404 })
  await prisma.$transaction(async tx => {
    if (existing.accountId) await tx.account.update({ where: { id: existing.accountId }, data: { balance: { increment: existing.amount } } })
    if (existing.creditCardId) await changeCardExpenseUsage(tx, userId, existing.creditCardId, Number(existing.amount), true)
    await tx.transaction.delete({ where: { id } })
  })
  return NextResponse.json({ success: true })
}
