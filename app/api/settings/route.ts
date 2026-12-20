import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma, toJson } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { isSupportedCurrency } from '@/lib/currency'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, currency: true, cashBuffer: true, paymentPlanningMode: true, monthlyExtraDebtBudget: true, createdAt: true },
  })

  return NextResponse.json(toJson(user))
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { name, email, currency, cashBuffer, paymentPlanningMode, monthlyExtraDebtBudget, currentPassword, newPassword } = body

  const user = await prisma.user.findUnique({ where: { id: session.user.id } })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const updateData: Record<string, unknown> = {}
  if (name !== undefined) updateData.name = name
  if (email !== undefined) updateData.email = email
  if (currency !== undefined) {
    if (!isSupportedCurrency(currency)) return NextResponse.json({ error: 'Unsupported currency' }, { status: 400 })
    updateData.currency = currency
  }
  if (cashBuffer !== undefined) {
    if (typeof cashBuffer !== 'number' || !Number.isFinite(cashBuffer) || cashBuffer < 0) return NextResponse.json({ error: 'Cash buffer must be a positive amount' }, { status: 400 })
    updateData.cashBuffer = cashBuffer
  }
  if (paymentPlanningMode !== undefined) {
    if (!['MINIMUMS_ONLY', 'FULL_CARD_DUES', 'PRIORITY_PAYOFF'].includes(paymentPlanningMode)) return NextResponse.json({ error: 'Choose a supported payment planning mode' }, { status: 400 })
    updateData.paymentPlanningMode = paymentPlanningMode
  }
  if (monthlyExtraDebtBudget !== undefined) {
    if (typeof monthlyExtraDebtBudget !== 'number' || !Number.isFinite(monthlyExtraDebtBudget) || monthlyExtraDebtBudget < 0) return NextResponse.json({ error: 'Extra debt budget must be zero or more' }, { status: 400 })
    updateData.monthlyExtraDebtBudget = monthlyExtraDebtBudget
  }

  if (newPassword) {
    if (!currentPassword) return NextResponse.json({ error: 'Current password required' }, { status: 400 })
    const valid = await bcrypt.compare(currentPassword, user.password)
    if (!valid) return NextResponse.json({ error: 'Invalid current password' }, { status: 400 })
    updateData.password = await bcrypt.hash(newPassword, 12)
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: updateData,
    select: { id: true, name: true, email: true, currency: true, cashBuffer: true, paymentPlanningMode: true, monthlyExtraDebtBudget: true },
  })

  return NextResponse.json(toJson(updated))
}
