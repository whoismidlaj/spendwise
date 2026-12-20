import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const conversation = await prisma.aiConversation.findFirst({ where: { id, userId: session.user.id }, include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } } })
  if (!conversation) return NextResponse.json({ error: 'Chat not found' }, { status: 404 })
  return NextResponse.json(conversation)
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const result = await prisma.aiConversation.deleteMany({ where: { id, userId: session.user.id } })
  if (!result.count) return NextResponse.json({ error: 'Chat not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}
