import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { encryptProviderKey } from '@/lib/ai-key-vault'

export const runtime = 'nodejs'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const config = await prisma.aiProviderConfig.findUnique({ where: { userId: session.user.id }, select: { provider: true, model: true, updatedAt: true } })
  return NextResponse.json({ configured: Boolean(config), provider: config?.provider ?? 'GEMINI', model: config?.model ?? 'gemini-helium', updatedAt: config?.updatedAt ?? null })
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!process.env.AI_KEY_ENCRYPTION_SECRET && !process.env.NEXTAUTH_SECRET) return NextResponse.json({ error: 'AI key encryption is not configured on this server' }, { status: 503 })
  let body: { apiKey?: unknown; model?: unknown; provider?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
  const provider = body.provider === 'OPENAI' ? 'OPENAI' : body.provider === 'GEMINI' || body.provider === undefined ? 'GEMINI' : null
  if (!provider) return NextResponse.json({ error: 'Choose Google Gemini or OpenAI' }, { status: 400 })
  const model = typeof body.model === 'string' ? body.model.trim() : provider === 'GEMINI' ? 'gemini-helium' : 'gpt-6.2-sol'
  if (apiKey.length < 20 || apiKey.length > 500) return NextResponse.json({ error: `Enter a valid ${provider === 'GEMINI' ? 'Google AI Studio' : 'OpenAI'} API key` }, { status: 400 })
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(model)) return NextResponse.json({ error: 'Model name contains unsupported characters' }, { status: 400 })
  try {
    const encryptedApiKey = encryptProviderKey(apiKey)
    const config = await prisma.aiProviderConfig.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id, provider, model, encryptedApiKey },
      update: { provider, model, encryptedApiKey },
      select: { provider: true, model: true, updatedAt: true },
    })
    return NextResponse.json({ configured: true, ...config })
  } catch {
    return NextResponse.json({ error: 'Unable to encrypt and save the provider key' }, { status: 500 })
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await prisma.aiProviderConfig.deleteMany({ where: { userId: session.user.id } })
  return NextResponse.json({ configured: false })
}
