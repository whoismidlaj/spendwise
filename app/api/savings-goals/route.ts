import { NextRequest, NextResponse } from 'next/server'
import { getRequestUserId } from '@/lib/request-auth'
import { prisma, toJson } from '@/lib/prisma'
import { z } from 'zod'

const goalSchema = z.object({
  name: z.string().trim().min(1).max(80),
  targetAmount: z.number().finite().positive(),
  currentAmount: z.number().finite().min(0).default(0),
  monthlyContribution: z.number().finite().min(0).default(0),
  targetDate: z.string().date().nullable().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
}).refine(value => value.currentAmount <= value.targetAmount, { message: 'Current amount cannot exceed the target amount' })
  .refine(value => value.monthlyContribution <= value.targetAmount - value.currentAmount, { message: 'Monthly contribution cannot exceed the remaining goal amount' })

export async function GET(req: NextRequest) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const goals = await prisma.savingsGoal.findMany({ where: { userId }, orderBy: [{ isActive: 'desc' }, { priority: 'desc' }, { createdAt: 'asc' }] })
  return NextResponse.json(toJson(goals))
}

export async function POST(req: NextRequest) {
  const userId = await getRequestUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = goalSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const goal = await prisma.savingsGoal.create({ data: { ...parsed.data, userId, targetDate: parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T12:00:00`) : null } })
  return NextResponse.json(toJson(goal), { status: 201 })
}
