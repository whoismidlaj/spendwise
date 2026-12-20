'use client'

import Link from 'next/link'
import { ArrowRight, Lock, Sparkles, User } from 'lucide-react'
import { Button, Card, Input, Select } from '@/components/ui'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'

export interface ProfileFormValues {
  name: string
  email: string
  currency: string
  cashBuffer: string
}

export interface PasswordFormValues {
  current: string
  new: string
  confirm: string
}

export function AiProviderSettingsLink() {
  return (
    <Link href="/settings/ai" className="block">
      <Card className="native-press flex items-center gap-3 p-4 transition-colors hover:bg-surface-offset">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary"><Sparkles size={18} aria-hidden /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Ask Spendwise AI</span><span className="mt-0.5 block text-xs text-gray-500">Connect your provider and manage your key</span></span>
        <ArrowRight size={17} className="text-primary" aria-hidden />
      </Card>
    </Link>
  )
}

export function ProfileSettingsSection({
  values,
  onChange,
  onSave,
  loading,
  message,
}: {
  values: ProfileFormValues
  onChange: (key: keyof ProfileFormValues, value: string) => void
  onSave: (event: React.FormEvent) => void
  loading: boolean
  message: string
}) {
  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center gap-2"><User size={16} className="text-primary" /><h2 className="font-semibold text-gray-900">Profile</h2></div>
      <form onSubmit={onSave} className="space-y-3">
        <Input label="Name" value={values.name} onChange={event => onChange('name', event.target.value)} />
        <Input label="Email" type="email" value={values.email} onChange={event => onChange('email', event.target.value)} />
        <Select label="Currency" value={values.currency} onChange={event => onChange('currency', event.target.value)}>
          {SUPPORTED_CURRENCIES.map(currency => <option key={currency.value} value={currency.value}>{currency.label}</option>)}
        </Select>
        <Input id="cash-buffer" label="Safety buffer" type="number" min="0" step="0.01" value={values.cashBuffer} onChange={event => onChange('cashBuffer', event.target.value)} />
        <p className="text-xs text-gray-500">The payment plan keeps this amount aside before showing money as safe to spend.</p>
        {message && <p className="text-xs text-success" role="status">{message}</p>}
        <Button type="submit" loading={loading}>Save Profile</Button>
      </form>
    </Card>
  )
}

export function PasswordSettingsSection({
  values,
  onChange,
  onSave,
  loading,
  message,
}: {
  values: PasswordFormValues
  onChange: (key: keyof PasswordFormValues, value: string) => void
  onSave: (event: React.FormEvent) => void
  loading: boolean
  message: string
}) {
  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center gap-2"><Lock size={16} className="text-primary" /><h2 className="font-semibold text-gray-900">Change Password</h2></div>
      <form onSubmit={onSave} className="space-y-3">
        <Input label="Current Password" type="password" value={values.current} onChange={event => onChange('current', event.target.value)} />
        <Input label="New Password" type="password" value={values.new} onChange={event => onChange('new', event.target.value)} />
        <Input label="Confirm Password" type="password" value={values.confirm} onChange={event => onChange('confirm', event.target.value)} />
        {message && <p className={`text-xs ${message.includes('!') ? 'text-success' : 'text-danger'}`} role="status">{message}</p>}
        <Button type="submit" loading={loading}>Change Password</Button>
      </form>
    </Card>
  )
}
