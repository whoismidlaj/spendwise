import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { now as currentTime } from '@/lib/clock'
import { occurrenceKey } from '@/lib/cover'
import { loadCovered, type CoveredObligation } from '@/lib/obligations'
import { atomic, PaymentError } from '@/lib/payments'
import { dateKey } from '@/lib/planning'
import { prisma, toJson } from '@/lib/prisma'
import { z } from 'zod'

const RECENT_RECEIPTS = 3
const cents = (value: number) => Math.round(value * 100)

// Loans and recurring payments someone else covers, with what each person owes now.
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const now = currentTime()
  const today = dateKey(now)
  const bySource = new Map<string, CoveredObligation[]>()
  for (const item of await loadCovered(prisma, session.user.id, now)) bySource.set(item.sourceId, [...(bySource.get(item.sourceId) ?? []), item])
  const sources = Array.from(bySource.values()).map(items => {
    // They owe once the user has paid the lender, or once the due date arrives.
    const open = items.filter(item => item.cover.outstanding > 0)
    const owed = open.filter(item => item.status === 'PAID' || dateKey(item.dueDate) <= today)
    const later = open.filter(item => !owed.includes(item))
    const recent = items.filter(item => item.cover.received > 0 && item.cover.outstanding === 0).slice(-RECENT_RECEIPTS)
    const sum = (rows: CoveredObligation[]) => rows.reduce((total, item) => total + cents(item.cover.outstanding), 0) / 100
    return {
      sourceId: items[0].sourceId, name: items[0].name, by: items[0].cover.by, owedNow: sum(owed),
      lateCount: owed.filter(item => dateKey(item.dueDate) < today).length,
      // Only loans have a known end.
      stillToCome: items[0].installmentNumber ? sum(later) : null,
      items: [...recent, ...owed, ...later.slice(0, 1)].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    }
  })
  return NextResponse.json(toJson(sources.sort((a, b) => b.owedNow - a.owedNow || a.name.localeCompare(b.name))))
}

const receiptSchema = z.object({
  // Obligation key from Payments or this route's GET.
  key: z.string().min(1),
  amount: z.number().finite().positive().multipleOf(0.01),
  receivedDate: z.string().date(),
  accountId: z.string().nullable().optional(),
})

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id
  const parsed = receiptSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const { key, amount, receivedDate, accountId } = parsed.data
  try {
    const created = await atomic(async tx => {
      const item = (await loadCovered(tx, userId, currentTime())).find(row => row.key === key)
      if (!item) throw new PaymentError('This payment is not marked as paid back by someone else', 404)
      if (cents(amount) > cents(item.cover.outstanding)) throw new PaymentError('This is more than they still owe for this payment')
      if (accountId && !await tx.account.findFirst({ where: { id: accountId, userId, isActive: true } })) throw new PaymentError('Account not found', 404)
      const date = new Date(`${receivedDate}T12:00:00`)
      let transactionId: string | null = null
      // A transfer, not income: the money goes on to the lender.
      if (accountId) {
        const ledger = await tx.transaction.create({ data: { userId, toAccountId: accountId, type: 'TRANSFER', managedPayment: true, amount, name: `Received from ${item.cover.by}: ${item.name}`, date } })
        transactionId = ledger.id
        await tx.account.update({ where: { id: accountId }, data: { balance: { increment: amount } } })
      }
      return tx.reimbursement.create({ data: {
        ...(item.sourceType === 'RECURRING' ? { paymentPlanId: item.sourceId } : { debtId: item.sourceId }),
        occurrenceKey: occurrenceKey(item.occurrenceId), amount, receivedDate: date, accountId: accountId || null, transactionId,
      } })
    })
    return NextResponse.json(toJson(created), { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: error instanceof PaymentError ? error.message : 'Unable to record money received' }, { status: error instanceof PaymentError ? error.status : 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id
  const parsed = z.object({ id: z.string().min(1) }).safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Receipt id is required' }, { status: 400 })
  try {
    await atomic(async tx => {
      const receipt = await tx.reimbursement.findFirst({ where: { id: parsed.data.id, OR: [{ debt: { userId } }, { paymentPlan: { userId } }] } })
      if (!receipt) throw new PaymentError('Receipt not found', 404)
      if (receipt.accountId) await tx.account.update({ where: { id: receipt.accountId }, data: { balance: { decrement: receipt.amount } } })
      if (receipt.transactionId) await tx.transaction.deleteMany({ where: { id: receipt.transactionId, userId } })
      await tx.reimbursement.delete({ where: { id: receipt.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof PaymentError ? error.message : 'Unable to undo' }, { status: error instanceof PaymentError ? error.status : 500 })
  }
}
