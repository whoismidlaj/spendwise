import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const conversations = await prisma.aiConversation.findMany({ where: { userId: session.user.id }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, title: true, createdAt: true, updatedAt: true } })
  return NextResponse.json(conversations)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let body: { title?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : ''
  if (!title) return NextResponse.json({ error: 'Enter a first message to start this chat.' }, { status: 400 })
  const conversation = await prisma.aiConversation.create({ data: { userId: session.user.id, title }, select: { id: true, title: true, createdAt: true, updatedAt: true } })
  return NextResponse.json(conversation, { status: 201 })
}
