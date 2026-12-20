import { NextRequest, NextResponse } from 'next/server'
import { getRequestUserId } from '@/lib/request-auth'
import { prisma, toJson } from '@/lib/prisma'
import { z } from 'zod'

const updateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  targetAmount: z.number().finite().positive().optional(),
  currentAmount: z.number().finite().min(0).optional(),
  monthlyContribution: z.number().finite().min(0).optional(),
  targetDate: z.string().date().nullable().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  isActive: z.boolean().optional(),
}).strict()

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const parsed = updateSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const current = await prisma.savingsGoal.findFirst({ where: { id, userId } })
  if (!current) return NextResponse.json({ error: 'Savings goal not found' }, { status: 404 })
  const targetAmount = parsed.data.targetAmount ?? Number(current.targetAmount)
  const currentAmount = parsed.data.currentAmount ?? Number(current.currentAmount)
  if (currentAmount > targetAmount) return NextResponse.json({ error: 'Current amount cannot exceed the target amount' }, { status: 400 })
  const remaining = targetAmount - currentAmount
  if (parsed.data.monthlyContribution !== undefined && parsed.data.monthlyContribution > remaining) return NextResponse.json({ error: 'Monthly contribution cannot exceed the remaining goal amount' }, { status: 400 })
  const monthlyContribution = Math.min(parsed.data.monthlyContribution ?? Number(current.monthlyContribution), remaining)
  const completedAt = currentAmount >= targetAmount ? (current.completedAt ?? new Date()) : null
  const goal = await prisma.savingsGoal.update({ where: { id }, data: { ...parsed.data, targetAmount, currentAmount, monthlyContribution, targetDate: parsed.data.targetDate === undefined ? undefined : parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T12:00:00`) : null, completedAt } })
  return NextResponse.json(toJson(goal))
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId } })
  if (!goal) return NextResponse.json({ error: 'Savings goal not found' }, { status: 404 })
  await prisma.savingsGoal.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
