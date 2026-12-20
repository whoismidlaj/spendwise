import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { toJson } from '@/lib/prisma'
import { atomic, PaymentError } from '@/lib/payments'
import { z } from 'zod'

const paySchema = z.object({ dueDate: z.string().date(), amount: z.number().finite().positive(), accountId: z.string().optional(), paidDate: z.string().date().optional(), balanceAlreadyUpdated: z.boolean().optional() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const parsed = paySchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const data = parsed.data
  try {
    const result = await atomic(async tx => {
      const plan = await tx.paymentPlan.findFirst({ where: { id, userId: session.user.id, isActive: true } })
      if (!plan) throw new PaymentError('Payment plan not found', 404)
      if (Number(plan.amount) !== data.amount) throw new PaymentError('Record the full planned amount. Use a card, loan, or debt record when you need partial-payment tracking.')
      const accountId = data.balanceAlreadyUpdated ? null : data.accountId || plan.accountId
      if (!accountId && !data.balanceAlreadyUpdated) throw new PaymentError('Choose the account used for this payment')
      if (accountId && !await tx.account.findFirst({ where: { id: accountId, userId: session.user.id, isActive: true } })) throw new PaymentError('Payment account not found', 404)
      const dueDate = new Date(`${data.dueDate}T12:00:00`)
      const paidAt = data.paidDate ? new Date(`${data.paidDate}T12:00:00`) : new Date()
      const existing = await tx.paymentPlanOccurrence.findUnique({ where: { paymentPlanId_dueDate: { paymentPlanId: id, dueDate } } })
      if (existing?.paidAt) throw new PaymentError('This scheduled payment is already recorded')
      let transactionId: string | null = null
      if (accountId) {
        await tx.account.update({ where: { id: accountId }, data: { balance: { decrement: data.amount } } })
        const ledger = await tx.transaction.create({ data: { userId: session.user.id, accountId, type: 'EXPENSE', amount: data.amount, name: `Planned payment: ${plan.name}`, date: paidAt, managedPayment: true } })
        transactionId = ledger.id
      }
      const payment = existing
        ? await tx.paymentPlanOccurrence.update({ where: { id: existing.id }, data: { amount: data.amount, paidAt, accountId, transactionId } })
        : await tx.paymentPlanOccurrence.create({ data: { paymentPlanId: id, dueDate, amount: data.amount, paidAt, accountId, transactionId } })
      return payment
    })
    return NextResponse.json(toJson(result))
  } catch (error) {
    return NextResponse.json({ error: error instanceof PaymentError ? error.message : 'Unable to record payment' }, { status: error instanceof PaymentError ? error.status : 500 })
  }
}

// Mark an occurrence unpaid: credit the account back and remove the exact ledger entry.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const parsed = z.object({ dueDate: z.string().date() }).safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  try {
    await atomic(async tx => {
      const plan = await tx.paymentPlan.findFirst({ where: { id, userId: session.user.id } })
      if (!plan) throw new PaymentError('Payment plan not found', 404)
      const occurrence = await tx.paymentPlanOccurrence.findUnique({ where: { paymentPlanId_dueDate: { paymentPlanId: id, dueDate: new Date(`${parsed.data.dueDate}T12:00:00`) } } })
      if (!occurrence?.paidAt) throw new PaymentError('This scheduled payment is not recorded as paid', 404)
      if (occurrence.accountId) await tx.account.update({ where: { id: occurrence.accountId }, data: { balance: { increment: occurrence.amount } } })
      const ledger = occurrence.transactionId
        ? await tx.transaction.findFirst({ where: { id: occurrence.transactionId, userId: session.user.id } })
        // Occurrences paid before ledger links existed fall back to the old name/amount match.
        : await tx.transaction.findFirst({ where: { userId: session.user.id, managedPayment: true, accountId: occurrence.accountId, amount: occurrence.amount, name: `Planned payment: ${plan.name}` }, orderBy: { createdAt: 'desc' } })
      if (ledger) await tx.transaction.delete({ where: { id: ledger.id } })
      await tx.paymentPlanOccurrence.delete({ where: { id: occurrence.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof PaymentError ? error.message : 'Unable to undo payment' }, { status: error instanceof PaymentError ? error.status : 500 })
  }
}
