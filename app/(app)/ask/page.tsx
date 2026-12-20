'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageCircle, Plus, Settings2, Sparkles, Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageContainer } from '@/components/ui/page'
import { Sheet } from '@/components/ui/sheet'

type Message = { id: string; role: 'user' | 'model'; text: string }
type Conversation = { id: string; title: string; updatedAt: string }
const suggestions = ['Why is my safe-to-spend this amount?', 'What is due before my next payday?', 'How much debt principal is left?', 'Help me find room to save this month']

function AnswerText({ text }: { text: string }) {
  const inline = (value: string, keyPrefix: string) => value.split(/(\*\*.+?\*\*|\*[^*]+\*)/g).map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>
    return <span key={key}>{part}
    </span>
  })
  return <div className="space-y-3">{text.trim().split(/\n\s*\n/).map((block, blockIndex) => {
    const lines = block.split('\n')
    const heading = lines.length === 1 ? lines[0].match(/^(#{1,3})\s+(.+)$/) : null
    if (heading) return <h3 key={blockIndex} className="pt-1 font-semibold">{inline(heading[2], `h${blockIndex}`)}</h3>
    if (lines.every(line => /^\s*[*-]\s+/.test(line))) return <ul key={blockIndex} className="list-disc space-y-1 pl-5">{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.replace(/^\s*[*-]\s+/, ''), `l${blockIndex}-${lineIndex}`)}</li>)}</ul>
    return <p key={blockIndex}>{lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}{inline(line, `p${blockIndex}-${lineIndex}`)}</span>)}</p>
  })}</div>
}

function recentDate(value: string) {
  const date = new Date(value)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1)
  if (date >= today) return 'Today'
  if (date >= yesterday) return 'Yesterday'
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export default function AskSpendwisePage() {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [composerHeight, setComposerHeight] = useState(76)
  const endRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const composerShellRef = useRef<HTMLFormElement>(null)

  const loadConversations = useCallback(async () => {
    const response = await fetch('/api/ai/conversations')
    if (response.ok) setConversations(await response.json())
  }, [])

  useEffect(() => {
    fetch('/api/ai/settings').then(response => response.json()).then(data => setConfigured(Boolean(data.configured))).catch(() => setConfigured(false))
    void loadConversations()
  }, [loadConversations])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, busy])
  useEffect(() => {
    const field = composerRef.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, 128)}px`
  }, [draft])
  useEffect(() => {
    const shell = composerShellRef.current
    if (!configured || !shell) return
    const measure = () => setComposerHeight(shell.getBoundingClientRect().height)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(shell)
    return () => observer.disconnect()
  }, [configured])

  async function openConversation(id: string) {
    setError('')
    const response = await fetch(`/api/ai/conversations/${id}`)
    const data = await response.json()
    if (!response.ok) { setError(data.error || 'Unable to open this chat'); return }
    setConversationId(id)
    setMessages(data.messages)
    setHistoryOpen(false)
    composerRef.current?.focus()
  }

  function newConversation() {
    setConversationId(null)
    setMessages([])
    setError('')
    setHistoryOpen(false)
    composerRef.current?.focus()
  }

  async function deleteConversation(id: string) {
    const response = await fetch(`/api/ai/conversations/${id}`, { method: 'DELETE' })
    if (!response.ok) { setError('Unable to delete this chat'); return }
    if (conversationId === id) newConversation()
    await loadConversations()
  }

  async function send(text = draft) {
    const message = text.trim()
    if (!message || busy || !configured) return
    setDraft(''); setError('')
    setMessages(items => [...items, { id: `pending-${Date.now()}`, role: 'user', text: message }])
    setBusy(true)
    try {
      let activeId = conversationId
      if (!activeId) {
        const created = await fetch('/api/ai/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: message }) })
        const conversation = await created.json()
        if (!created.ok) throw new Error(conversation.error || 'Unable to start this chat')
        activeId = conversation.id
        setConversationId(activeId)
      }
      const response = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, conversationId: activeId }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to get an answer')
      setMessages(items => [...items, { id: `answer-${Date.now()}`, role: 'model', text: data.answer }])
      await loadConversations()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to reach your AI provider. Try again.')
    } finally { setBusy(false) }
  }

  return <PageContainer className="flex h-full min-h-0 max-w-2xl flex-col space-y-0 gap-0 overflow-hidden px-0 pb-0 pt-2 sm:px-4 sm:pt-4">
    <header className="shrink-0 px-4 pb-3 sm:px-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.14em] text-primary"><Sparkles size={14} aria-hidden />Ask Spendwise</p><h2 className="mt-1 truncate text-xl font-bold tracking-tight">A clearer money plan</h2></div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label="Recent chats" aria-expanded={historyOpen} onClick={() => setHistoryOpen(value => !value)} className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><MessageCircle size={19} aria-hidden /></button>
          <button type="button" aria-label="Start a new chat" onClick={newConversation} className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><Plus size={19} aria-hidden /></button>
          <Link href="/settings/ai" aria-label="AI provider settings" className="grid size-10 place-items-center rounded-full text-gray-600 hover:bg-surface-offset"><Settings2 size={18} aria-hidden /></Link>
        </div>
      </div>
    </header>

    <div className="mx-4 mb-3 flex shrink-0 items-start gap-2.5 rounded-2xl border border-border bg-surface-card px-3 py-2.5 text-xs leading-5 text-gray-600 sm:mx-0"><Sparkles size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden /><p>Answers can use your saved accounts, debts, card dues, income, savings goals, recorded expenses, and payment history. Unlogged spending may be missing; verify important figures in Spendwise.</p></div>

    <section aria-label="Conversation" aria-live="polite" style={{ paddingBottom: `${composerHeight + 12}px` }} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-0">
      {configured === false && !messages.length && <Card className="space-y-3 p-5 text-center"><div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><Settings2 size={21} aria-hidden /></div><h3 className="font-semibold">Connect your AI provider</h3><p className="text-sm text-gray-600">Add a Gemini or OpenAI key in Settings. It is encrypted and never shown again.</p><Link href="/settings/ai" className="native-press inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-[var(--on-accent)]">Set up provider</Link></Card>}
      {configured && !messages.length && <div className="flex min-h-full flex-col justify-center gap-4 py-5"><div><h3 className="text-lg font-semibold">What would you like to understand?</h3><p className="mt-1 text-sm text-gray-500">Choose a prompt or ask in your own words.</p></div><div className="grid gap-2 sm:grid-cols-2">{suggestions.map(prompt => <button key={prompt} type="button" onClick={() => void send(prompt)} className="native-press min-h-12 rounded-2xl border border-border bg-surface-card px-3.5 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-offset">{prompt}</button>)}</div></div>}
      {messages.map(message => <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[92%] rounded-3xl px-4 py-3 text-sm leading-6 sm:max-w-[85%] ${message.role === 'user' ? 'rounded-br-lg bg-primary text-[var(--on-accent)]' : 'rounded-bl-lg border border-border bg-surface-card text-gray-800'}`}>{message.role === 'model' ? <AnswerText text={message.text} /> : message.text}</div></div>)}
      {busy && <div role="status" className="w-fit rounded-full border border-border bg-surface-card px-4 py-2.5 text-xs text-gray-600">Thinking through your plan…</div>}
      {error && <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}{error.includes('Settings') && <Link href="/settings/ai" className="ml-1 font-semibold underline">Set up provider</Link>}</div>}
      <div ref={endRef} />
    </section>

    {configured && <form ref={composerShellRef} onSubmit={event => { event.preventDefault(); void send() }} className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-canvas via-canvas/95 to-canvas/0 px-3 pb-[max(6px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm">
      <label htmlFor="ask-message" className="sr-only">Ask a question about your plan</label>
      <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-[1.6rem] border border-border bg-surface-card p-1.5 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
        <textarea ref={composerRef} id="ask-message" value={draft} onChange={event => setDraft(event.target.value.slice(0, 1800))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} rows={1} maxLength={1800} placeholder="Message Spendwise…" className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-3 text-base leading-5 text-gray-900 outline-none placeholder:text-gray-500" />
        <Button type="submit" aria-label="Send message" disabled={busy || !draft.trim()} className="size-11 min-h-11 shrink-0 rounded-full p-0"><ArrowUp size={19} aria-hidden /></Button>
      </div>
    </form>}
    <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Recent chats">
      <div className="space-y-3 pb-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-offset px-3 py-3"><div><p className="text-sm font-semibold">Your conversations</p><p className="mt-0.5 text-xs text-gray-500">Private to your account · {conversations.length} saved</p></div><Button size="sm" onClick={newConversation} className="shrink-0 gap-1"><Plus size={14} aria-hidden />New chat</Button></div>
        {conversations.length ? <Card className="overflow-hidden p-1">{conversations.map(item => <div key={item.id} className={`flex items-center gap-2 rounded-2xl p-2 ${conversationId === item.id ? 'bg-primary/10' : ''}`}><button type="button" onClick={() => void openConversation(item.id)} className="min-h-12 min-w-0 flex-1 rounded-xl px-2 text-left"><span className="block truncate text-sm font-medium">{item.title}</span><span className="mt-0.5 block text-xs text-gray-500">{recentDate(item.updatedAt)}{conversationId === item.id ? ' · Open now' : ''}</span></button><button type="button" aria-label={`Delete chat ${item.title}`} onClick={() => void deleteConversation(item.id)} className="grid size-10 shrink-0 place-items-center rounded-full text-gray-500 transition-colors hover:bg-danger/10 hover:text-danger"><Trash2 size={16} aria-hidden /></button></div>)}</Card> : <Card className="px-4 py-10 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><MessageCircle size={20} aria-hidden /></span><p className="mt-3 text-sm font-semibold">No saved chats yet</p><p className="mt-1 text-xs leading-5 text-gray-500">Start a conversation and it will be easy to find here later.</p></Card>}
      </div>
    </Sheet>
  </PageContainer>
}
