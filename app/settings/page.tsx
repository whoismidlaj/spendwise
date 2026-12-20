'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'
import { signOut } from 'next-auth/react'
import { setActiveCurrency } from '@/lib/currency'
import {
  AiProviderSettingsLink,
  PasswordSettingsSection,
  ProfileSettingsSection,
} from '@/components/settings/AccountSettingsSections'
import {
  BackupRestoreSection,
  ClearFinancialDataSection,
} from '@/components/settings/DataManagementSections'

interface UserProfile {
  id: string
  name: string
  email: string
  currency: string
  cashBuffer: number
}

export default function SettingsPage() {
  const [form, setForm] = useState({ name: '', email: '', currency: 'INR', cashBuffer: '' })
  const [password, setPassword] = useState({ current: '', new: '', confirm: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')

  async function loadProfile() {
    const user = await fetch('/api/settings').then(response => response.json()) as UserProfile
    setForm({ name: user.name ?? '', email: user.email ?? '', currency: user.currency ?? 'INR', cashBuffer: String(user.cashBuffer ?? 0) })
  }

  useEffect(() => { void loadProfile() }, [])

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    setSavingProfile(true)
    setProfileMessage('')
    try {
      const response = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, email: form.email, currency: form.currency, cashBuffer: Number(form.cashBuffer || 0) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to save profile')
      setActiveCurrency(result.currency)
      setProfileMessage('Profile saved!')
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : 'Unable to save profile')
    } finally {
      setSavingProfile(false)
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault()
    setPasswordMessage('')
    if (password.new !== password.confirm) {
      setPasswordMessage('Passwords do not match')
      return
    }

    setSavingPassword(true)
    try {
      const response = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: password.current, newPassword: password.new }),
      })
      const result = await response.json()
      setPasswordMessage(response.ok ? 'Password changed!' : result.error || 'Unable to change password')
    } catch {
      setPasswordMessage('Network error while changing password')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 px-3 py-3 pb-8 sm:space-y-4 sm:px-4 sm:py-4">
      <AiProviderSettingsLink />
      <ProfileSettingsSection
        values={form}
        onChange={(key, value) => setForm(current => ({ ...current, [key]: value }))}
        onSave={saveProfile}
        loading={savingProfile}
        message={profileMessage}
      />
      <PasswordSettingsSection
        values={password}
        onChange={(key, value) => setPassword(current => ({ ...current, [key]: value }))}
        onSave={changePassword}
        loading={savingPassword}
        message={passwordMessage}
      />
      <BackupRestoreSection onRestored={loadProfile} />
      <ClearFinancialDataSection onCleared={loadProfile} />
      <div className="flex items-center justify-between border-t border-border px-1 pt-2">
        <span className="text-sm text-gray-600">Sign out of your account</span>
        <Button variant="outline" size="sm" onClick={() => signOut({ callbackUrl: '/login' })}>Sign Out</Button>
      </div>
    </div>
  )
}
