'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, Check, KeyRound, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, Input, PageContainer, Select } from '@/components/ui'

type Provider = 'GEMINI' | 'OPENAI'
type Config = { configured: boolean; provider: Provider; model: string }

export default function AiSettingsPage() {
  const [config, setConfig] = useState<Config>({ configured: false, provider: 'GEMINI', model: 'gemini-helium' })
  const [provider, setProvider] = useState<Provider>('GEMINI')
  const [key, setKey] = useState('')
  const [model, setModel] = useState('gemini-helium')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/ai/settings', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!data || controller.signal.aborted) return
        setConfig(data)
        setProvider(data.provider)
        setModel(data.model)
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setReady(true) })
    return () => controller.abort()
  }, [])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      const response = await fetch('/api/ai/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey: key, model, provider }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to save provider settings')
      setKey(''); setConfig(data); setMessage('Key saved securely. It is never shown again.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save provider settings') }
    finally { setBusy(false) }
  }

  async function removeKey() {
    setBusy(true); setError('')
    try {
      const response = await fetch('/api/ai/settings', { method: 'DELETE' })
      if (!response.ok) throw new Error('Unable to remove the saved key')
      setConfig(current => ({ ...current, configured: false })); setMessage('Provider key removed.'); setRemoveOpen(false)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to remove key') }
    finally { setBusy(false) }
  }

  return <PageContainer className="max-w-2xl space-y-4">
    <Link href="/settings" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-primary"><ArrowLeft size={16} aria-hidden />Settings</Link>
    <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Ask Spendwise</p><h2 className="mt-1 text-2xl font-bold tracking-tight">AI provider</h2><p className="mt-1 text-sm text-gray-600">Choose a provider and connect your own key. Spendwise sends your question, recent chat context, and a read-only snapshot of saved accounts, debts, card dues, income, savings goals, recorded expenses, and payment history.</p></div>

    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Sparkles size={19} aria-hidden /></span><div><h3 className="font-semibold">Choose an AI provider</h3><p className="mt-0.5 text-xs text-gray-600">Your key is encrypted on this server and never sent to the browser after saving.</p></div></div>
      <form onSubmit={save} className="space-y-3">
        <Select label="Provider" value={provider} disabled={!ready} onChange={event => { const next = event.target.value as Provider; setProvider(next); setModel(next === 'GEMINI' ? 'gemini-helium' : 'gpt-6.2-sol') }}>
          <option value="GEMINI">Google Gemini · AI Studio</option><option value="OPENAI">OpenAI</option>
        </Select>
        <Input label={`${config.configured ? 'Replace ' : ''}${provider === 'GEMINI' ? 'Google AI Studio' : 'OpenAI'} API key`} type="password" autoComplete="new-password" inputMode="text" value={key} onChange={event => setKey(event.target.value)} placeholder={config.configured ? 'Enter a new key to replace the saved one' : 'Paste your API key'} required minLength={20} maxLength={500} disabled={!ready} />
        <Input label="Model" value={model} onChange={event => setModel(event.target.value)} autoComplete="off" required maxLength={100} disabled={!ready} />
        <p className="text-xs text-gray-500">Use a model ID enabled for your provider account. Provider limits and any usage charges are managed by the provider. Get keys from <a href={provider === 'GEMINI' ? 'https://aistudio.google.com/apikey' : 'https://platform.openai.com/api-keys'} target="_blank" rel="noreferrer" className="font-medium text-primary underline">{provider === 'GEMINI' ? 'Google AI Studio' : 'OpenAI Platform'}</a>.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {message && <p role="status" className="flex items-center gap-1.5 text-sm text-success"><Check size={16} aria-hidden />{message}</p>}
        <Button type="submit" size="lg" loading={busy}>{config.configured ? 'Replace and save key' : 'Save provider key'}</Button>
      </form>
      {config.configured && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="inline-flex items-center gap-2 text-xs text-gray-600"><ShieldCheck size={16} className="text-success" aria-hidden />Key saved securely · hidden</p>
        <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveOpen(true)}><Trash2 size={14} aria-hidden />Remove key</Button>
      </div>}
    </Card>

    <Card className="space-y-2 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><KeyRound size={16} className="text-primary" aria-hidden />Privacy and control</h3>
      <ul className="space-y-1.5 text-xs leading-5 text-gray-600">
        <li>Your chat stays in this browser session and is not saved by Spendwise. Provider processing follows that provider&apos;s terms.</li>
        <li>Only the current financial snapshot and recent messages are sent to your selected provider when you ask.</li>
        <li>Spendwise AI is read-only. It cannot pay bills, change balances, or edit your plan.</li>
        <li>AI guidance can be wrong; review important amounts in the app before acting.</li>
      </ul>
    </Card>
    {config.configured && <Link href="/ask" className="block"><Button size="lg" className="w-full">Open Ask Spendwise</Button></Link>}
    <ConfirmDialog open={removeOpen} title="Remove provider key?" destructive confirmLabel="Remove key" loading={busy} message="Ask Spendwise will stop working until you connect a provider key again. Your saved chats remain in your account and can be deleted from Recent chats." onConfirm={removeKey} onCancel={() => setRemoveOpen(false)} />
  </PageContainer>
}
