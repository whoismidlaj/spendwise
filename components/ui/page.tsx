import React from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from './display'
import { SlidingTabs } from './SlidingTabs'

// One page rhythm for every screen: width, gutters and vertical spacing.
export function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto max-w-3xl space-y-5 px-4 py-4 sm:space-y-6 sm:px-6 sm:py-6', className)}>{children}</div>
}

export function SummaryCard({ label, value, detail, children }: { label: string; value: React.ReactNode; detail?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-[#115e59] via-[#0f766e] to-[#0e7490] p-5 text-white shadow-[0_18px_40px_rgba(15,118,110,0.20)] sm:p-6">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <p className="relative text-sm font-medium text-white/75">{label}</p>
      <p className="relative mt-2 whitespace-nowrap text-[2.1rem] font-semibold tracking-tight tabular-nums sm:text-5xl">{value}</p>
      {detail && <p className="relative mt-2 max-w-prose text-xs leading-5 text-white/75">{detail}</p>}
      {children && <div className="relative mt-5 border-t border-white/15 pt-4">{children}</div>}
    </Card>
  )
}

export function SectionHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-1">
      <div className="min-w-0"><h2 className="font-semibold">{title}</h2>{description && <p className="text-xs text-gray-500">{description}</p>}</div>
      {action}
    </div>
  )
}

export function RecordList({ children, label }: { children: React.ReactNode; label?: string }) {
  return <Card className="overflow-hidden"><ul aria-label={label} className="divide-y divide-border">{children}</ul></Card>
}

interface RecordRowProps {
  icon?: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  amount?: React.ReactNode
  actions?: React.ReactNode
  muted?: boolean
}

export function RecordRow({ icon, title, subtitle, amount, actions, muted }: RecordRowProps) {
  return (
    <li className={cn('flex items-center gap-3 px-3.5 py-3.5', muted && 'opacity-70')}>
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{title}</div>{subtitle && <div className="mt-0.5 truncate text-[11px] text-gray-500">{subtitle}</div>}</div>
      <div className="shrink-0 text-right">{amount && <div className="text-sm font-bold tabular-nums">{amount}</div>}{actions && <div className="mt-1 flex justify-end gap-1.5">{actions}</div>}</div>
    </li>
  )
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <Card className="p-8 text-center">
      {icon && <div className="mx-auto flex justify-center text-gray-400" aria-hidden="true">{icon}</div>}
      <p className="mt-2 font-semibold">{title}</p>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </Card>
  )
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return <Card className="p-8 text-sm text-gray-500"><div role="status" className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden="true" />{label}</div></Card>
}

export function InlineError({ message }: { message?: string }) {
  if (!message) return null
  return <p role="alert" className="flex items-start gap-1.5 text-sm text-danger"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />{message}</p>
}

export function FormSection({ title, description, children }: { title?: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-3">
      {title && <legend className="px-1 text-sm font-semibold">{title}</legend>}
      {description && <p className="text-xs text-gray-500">{description}</p>}
      {children}
    </fieldset>
  )
}

export interface SectionTab { id: string; label: string }

// Backwards-compatible named wrapper; new switchers should use SlidingTabs directly.
export function SegmentedControl(props: { items: SectionTab[]; active: string; onChange: (id: string) => void; label: string; className?: string; tone?: 'surface' | 'inverse' }) {
  return <SlidingTabs {...props} />
}

// Accessible tab list with arrow-key navigation; the active tab is reflected by the caller (e.g. in the URL).
export function SectionTabs({ tabs, active, onChange, label }: { tabs: SectionTab[]; active: string; onChange: (id: string) => void; label: string }) {
  return <SlidingTabs items={tabs} active={active} onChange={onChange} label={label} shape="pill" />
}
