import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { Card } from '@/components/ui'

type Setup = { hasAccount: boolean; hasMonthlyIncome: boolean }

export function DashboardSetupGuide({ setup }: { setup: Setup }) {
  if (setup.hasAccount && setup.hasMonthlyIncome) return null

  const steps = [
    { id: 'account', done: setup.hasAccount, title: 'Add your current account balance', href: '/accounts?section=banks' },
    { id: 'income', done: setup.hasMonthlyIncome, title: 'Add your expected monthly income', href: '/income' },
  ]

  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div>
        <h3 className="text-sm font-semibold">Set up your monthly plan</h3>
        <p className="mt-1 text-xs leading-5 text-gray-500">Start with these two numbers. Add bills, EMIs, and savings goals whenever you’re ready.</p>
      </div>
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={step.id}>
            {step.done ? (
              <div className="flex min-h-11 items-center gap-3 rounded-xl bg-success/5 px-3 text-sm text-gray-600">
                <span className="grid size-6 place-items-center rounded-full bg-success/10 text-success"><Check size={14} aria-hidden /></span>
                <span className="flex-1">{step.title}</span>
                <span className="text-xs text-success">Added</span>
              </div>
            ) : (
              <Link href={step.href} className="native-press flex min-h-11 items-center gap-3 rounded-xl bg-surface-offset px-3 text-sm font-medium transition-colors hover:bg-primary-light">
                <span className="grid size-6 place-items-center rounded-full bg-surface-card text-xs font-semibold text-gray-500">{index + 1}</span>
                <span className="flex-1">{step.title}</span>
                <ArrowRight size={16} className="text-primary" aria-hidden />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </Card>
  )
}
