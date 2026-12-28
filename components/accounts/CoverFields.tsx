'use client'
import { DatePicker, Input, Select } from '@/components/ui'
import type { CoverMode } from '@/lib/cover'

export type CoverSource = { coveredBy?: string | null; coveredAmount?: number | null; coverMode?: CoverMode; coveredFrom?: string | null }
export type CoverForm = { on: boolean; by: string; amount: string; mode: CoverMode; from: string }

export const coverForm = (source?: CoverSource): CoverForm => ({
  on: Boolean(source?.coveredBy), by: source?.coveredBy ?? '', amount: source?.coveredAmount != null ? String(source.coveredAmount) : '',
  mode: source?.coverMode ?? 'EXCLUDE', from: source?.coveredFrom?.slice(0, 10) ?? new Date().toLocaleDateString('en-CA'),
})

export const coverBody = (form: CoverForm) => form.on
  ? { coveredBy: form.by, coveredAmount: form.amount ? Number(form.amount) : null, coverMode: form.mode, coveredFrom: form.from }
  : { coveredBy: null }

/** "Someone else pays this back" settings, shared by loans and recurring payments. */
export function CoverFields({ value, onChange }: { value: CoverForm; onChange: (value: CoverForm) => void }) {
  const set = (change: Partial<CoverForm>) => onChange({ ...value, ...change })
  return <div className="space-y-3 rounded-xl bg-surface-offset p-3">
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={value.on} onChange={event => set({ on: event.target.checked })} />
      <span><span className="block font-medium">Someone else pays this back</span><span className="mt-0.5 block text-xs text-gray-500">It is in your name, but the money comes from them.</span></span>
    </label>
    {value.on && <>
      <Input label="Who pays you back?" value={value.by} onChange={event => set({ by: event.target.value })} maxLength={80} required />
      <Input label="Their share of each payment" type="number" min="0.01" step="0.01" value={value.amount} onChange={event => set({ amount: event.target.value })} placeholder="Leave empty if they pay all of it" />
      <Select label="In my totals" value={value.mode} onChange={event => set({ mode: event.target.value as CoverMode })}>
        <option value="EXCLUDE">Don&apos;t count their share</option>
        <option value="UNTIL_RECEIVED">Count it until they pay me</option>
      </Select>
      <p className="text-xs text-gray-500">{value.mode === 'EXCLUDE' ? 'Their share stays out of what you need to handle and safe to spend.' : 'Their share counts as yours until you record their money.'}</p>
      <DatePicker label="Track payments due from" value={value.from} onChange={event => set({ from: event.target.value })} required />
      <p className="text-xs text-gray-500">Anything due earlier is treated as already settled between you.</p>
    </>}
  </div>
}
