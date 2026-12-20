'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, RotateCcw, Settings2, Sparkles } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageContainer } from '@/components/ui/page'

type Message = { role: 'user' | 'model'; text: string }
const suggestions = ['Why is my safe-to-spend this amount?', 'What is due before my next payday?', 'How much debt principal is left?', 'Help me find room to save this month']

export default function AskSpendwisePage() {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { fetch('/api/ai/settings').then(response => response.json()).then(data => setConfigured(Boolean(data.configured))).catch(() => setConfigured(false)) }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, busy])

  async function send(text = draft) {
    const message = text.trim()
    if (!message || busy || !configured) return
    setDraft(''); setError('')
    const history = messages.slice(-8)
    setMessages(items => [...items, { role: 'user', text: message }])
    setBusy(true)
    try {
      const response = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, history }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to get an answer')
      setMessages(items => [...items, { role: 'model', text: data.answer }])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to reach Gemini. Try again.')
    } finally { setBusy(false) }
  }

  return <PageContainer className="flex min-h-full max-w-2xl flex-col gap-4 pb-28">
    <div className="flex items-center justify-between gap-3">
      <div><p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[.14em] text-primary"><Sparkles size={14} aria-hidden />Ask Spendwise</p><h2 className="mt-1 text-2xl font-bold tracking-tight">A clearer money plan</h2></div>
      <div className="flex items-center gap-1">
        {messages.length > 0 && <button type="button" aria-label="Start a new chat" onClick={() => { setMessages([]); setError('') }} className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><RotateCcw size={17} aria-hidden /></button>}
        <Link href="/settings/ai" aria-label="AI provider settings" className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><Settings2 size={18} aria-hidden /></Link>
      </div>
    </div>

    <Card className="flex items-start gap-2.5 p-3 text-xs leading-5 text-gray-600"><Sparkles size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden /><p>Answers use your saved plan and balances. Daily spending you have not recorded may be missing. AI can make mistakes; review important numbers in Spendwise.</p></Card>

    {configured === false ? <Card className="space-y-3 p-5 text-center"><div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><Settings2 size={21} aria-hidden /></div><h3 className="font-semibold">Connect your AI provider</h3><p className="text-sm text-gray-600">Add a Google Gemini or OpenAI key in Settings. It is encrypted and never shown again.</p><Link href="/settings/ai" className="native-press inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-[var(--on-accent)]">Set up provider</Link></Card> : null}

    {configured && messages.length === 0 && <section className="space-y-3" aria-label="Suggested questions"><div className="px-1"><h3 className="text-sm font-semibold">What would you like to understand?</h3><p className="mt-0.5 text-xs text-gray-500">Choose a starting point or ask in your own words.</p></div><div className="grid gap-2 sm:grid-cols-2">{suggestions.map(prompt => <button key={prompt} type="button" onClick={() => send(prompt)} className="native-press min-h-12 rounded-2xl border border-border bg-surface-card px-3.5 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-offset">{prompt}</button>)}</div></section>}

    <section aria-label="Conversation" aria-live="polite" className="space-y-3">
      {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[90%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'rounded-br-lg bg-primary text-[var(--on-accent)]' : 'rounded-bl-lg border border-border bg-surface-card text-gray-800'}`}>{message.text}</div></div>)}
      {busy && <div role="status" className="w-fit rounded-full border border-border bg-surface-card px-4 py-2.5 text-xs text-gray-600">Thinking through your plan…</div>}
      {error && <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}{error.includes('Settings') && <Link href="/settings/ai" className="ml-1 font-semibold underline">Set up provider</Link>}</div>}
      <div ref={endRef} />
    </section>

    {configured && <form onSubmit={event => { event.preventDefault(); void send() }} className="sticky bottom-0 z-20 mt-auto bg-canvas/95 pb-3 pt-2 backdrop-blur-xl">
      <label htmlFor="ask-message" className="sr-only">Ask a question about your plan</label>
      <div className="flex items-end gap-2 rounded-[1.6rem] border border-border bg-surface-card p-2 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
        <textarea id="ask-message" value={draft} onChange={event => setDraft(event.target.value.slice(0, 1800))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} rows={1} maxLength={1800} placeholder="Ask about this month…" className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-3 text-base leading-5 text-gray-900 outline-none placeholder:text-gray-500" />
        <Button type="submit" aria-label="Send message" disabled={busy || !draft.trim()} className="size-11 min-h-11 shrink-0 rounded-full p-0"><ArrowUp size={19} aria-hidden /></Button>
      </div>
      <p className="px-3 pt-1.5 text-[10px] text-gray-500">Enter to send · Shift+Enter for a new line · Chat is not saved</p>
    </form>}
  </PageContainer>
}
