'use client'

import { useState } from 'react'
import { AlertTriangle, Database, Download, Trash2, Upload } from 'lucide-react'
import { Button, Card, ConfirmDialog, Input, Sheet } from '@/components/ui'
import { cn } from '@/lib/utils'

type RestorePreview = {
  version: string
  counts: Record<string, number>
  warnings: string[]
  notes: string[]
  replaces: Record<string, number>
}

export function BackupRestoreSection({ onRestored }: { onRestored: () => Promise<void> }) {
  const [restoring, setRestoring] = useState(false)
  const [restoreMsg, setRestoreMsg] = useState('')
  const [pendingRestore, setPendingRestore] = useState<{ data: unknown; preview: RestorePreview } | null>(null)

  async function handleRestore(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setRestoreMsg('')
    setRestoring(true)
    try {
      const contents = await file.text()
      let data: unknown
      try { data = JSON.parse(contents) } catch { throw new Error('The file is not valid JSON, or it was cut off before the end') }
      const response = await fetch('/api/restore?preview=1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      const result = await response.json()
      if (!response.ok) throw new Error([result.error, ...(result.details ?? [])].filter(Boolean).join(' · ') || 'Restore failed')
      setPendingRestore({ data, preview: result })
    } catch (error) {
      setRestoreMsg(error instanceof Error ? error.message : 'Invalid backup file format')
    } finally {
      setRestoring(false)
    }
  }

  async function confirmRestore() {
    if (!pendingRestore) return
    setRestoring(true)
    setRestoreMsg('')
    try {
      const response = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pendingRestore.data) })
      const result = await response.json()
      if (!response.ok) throw new Error([result.error, ...(result.details ?? [])].filter(Boolean).join(' · ') || 'Restore failed')
      const restored = result.restored
      setRestoreMsg(`Backup restored successfully: ${restored.accounts} accounts, ${restored.creditCards} cards, ${restored.debts} loans/debts (${restored.debtPayments} payments), ${restored.paymentPlans} recurring payments, ${restored.incomeSources} income sources.${result.notes?.length ? ` ${result.notes.join(' ')}` : ''}`)
      setPendingRestore(null)
      await onRestored()
    } catch (error) {
      setRestoreMsg(error instanceof Error ? error.message : 'Restore failed')
      setPendingRestore(null)
    } finally {
      setRestoring(false)
    }
  }

  return (
    <>
      <Card className="p-4">
        <div className="mb-4 flex items-center gap-2"><Database size={16} className="text-primary" /><h2 className="font-semibold text-gray-900">Backup &amp; Restore</h2></div>
        <p className="mb-4 text-xs text-gray-500">Download one JSON backup of your Spendwise data, or restore from a previous backup.</p>
        <div className="flex flex-col gap-3">
          <a href="/api/backup" download className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-medium text-[var(--on-accent)] transition-all hover:bg-primary-hover"><Download size={16} aria-hidden /> Download Backup (JSON)</a>
          <div className="relative">
            <input type="file" accept=".json" onChange={handleRestore} className="hidden" id="restore-file" disabled={restoring} />
            <label htmlFor="restore-file" className={cn('inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-border px-4 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-surface-offset', restoring && 'pointer-events-none opacity-50')}>
              <Upload size={16} className="mr-2" aria-hidden />{restoring ? 'Restoring...' : 'Restore Backup (JSON)'}
            </label>
          </div>
          {restoreMsg && <p className={cn('mt-1 text-center text-xs', restoreMsg.includes('successfully') ? 'text-success' : 'text-danger')} role="status">{restoreMsg}</p>}
        </div>
      </Card>
      <ConfirmDialog
        open={Boolean(pendingRestore)} title="Replace your data with this backup?" confirmLabel="Replace my data" destructive loading={restoring}
        onCancel={() => setPendingRestore(null)} onConfirm={confirmRestore}
        message={pendingRestore && <div className="space-y-3">
          <p>Backup version {pendingRestore.preview.version}. Restoring replaces everything currently in your account.</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-surface-offset p-3 text-xs">
            {([['accounts', 'Accounts'], ['creditCards', 'Cards'], ['debts', 'Loans & debts'], ['debtPayments', 'Loan payments'], ['paymentPlans', 'Recurring payments'], ['reimbursements', 'Money received from others'], ['incomeSources', 'Income sources'], ['ledgerEntries', 'Ledger entries']] as const).map(([key, label]) => <div key={key} className="flex justify-between gap-2"><dt>{label}</dt><dd className="font-semibold tabular-nums">{pendingRestore.preview.counts[key] ?? 0}</dd></div>)}
          </dl>
          {pendingRestore.preview.warnings.map(warning => <p key={warning} className="text-xs text-warning">{warning}</p>)}
          {pendingRestore.preview.notes.map(note => <p key={note} className="text-xs text-gray-500">{note}</p>)}
        </div>}
      />
    </>
  )
}

export function ClearFinancialDataSection({ onCleared }: { onCleared: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [clearing, setClearing] = useState(false)
  const [message, setMessage] = useState('')

  async function clearData() {
    setClearing(true)
    setMessage('')
    try {
      const response = await fetch('/api/settings/clear-data', { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to clear data')
      setMessage('All financial data cleared successfully!')
      setOpen(false)
      setConfirmText('')
      await onCleared()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Network error while clearing data')
    } finally {
      setClearing(false)
    }
  }

  return (
    <>
      <Card className="border-danger/30 p-4">
        <h2 className="mb-3 font-semibold text-danger">Danger Zone</h2>
        <div className="space-y-4">
          <div className="rounded-xl border border-danger/25 bg-danger/10 p-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={18} aria-hidden />
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-danger">Clear All Data</h3>
                <p className="mt-0.5 text-xs text-gray-600">Permanently delete all accounts, cards, bills, income, loans, debts, lending, and their payment history.</p>
                {message && <p className={cn('mt-2 text-xs font-medium', message.includes('successfully') ? 'text-success' : 'text-danger')} role="status">{message}</p>}
                <div className="mt-3"><Button id="clear-data-btn" variant="danger" size="sm" loading={clearing} onClick={() => { setMessage(''); setConfirmText(''); setOpen(true) }}><Trash2 size={14} className="mr-1.5" aria-hidden />Clear Data</Button></div>
              </div>
            </div>
          </div>
        </div>
      </Card>
      <Sheet open={open} onClose={() => { if (!clearing) { setOpen(false); setConfirmText('') } }} title="Clear All Financial Data">
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-danger/25 bg-danger/10 p-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={20} aria-hidden />
            <div className="space-y-1 text-xs text-gray-900">
              <p className="text-sm font-semibold text-danger">Warning: This action is irreversible!</p>
              <p>This will permanently erase all your:</p>
              <ul className="ml-1 list-inside list-disc space-y-0.5 text-gray-700"><li>Bank, Wallet &amp; Cash Accounts</li><li>Credit Cards &amp; Pay Later Accounts</li><li>Recurring bills and their payment history</li><li>Loans, EMIs, debts, and lending</li><li>Income and salary plans</li></ul>
            </div>
          </div>
          <div className="space-y-2"><label className="text-xs font-medium text-gray-700">Type <strong className="font-bold text-danger">DELETE</strong> to confirm:</label><Input id="confirm-delete-input" value={confirmText} onChange={event => setConfirmText(event.target.value)} placeholder="DELETE" className="font-mono text-sm" autoFocus /></div>
          <div className="flex gap-2 pt-2">
            <Button id="cancel-clear-btn" variant="outline" className="flex-1" disabled={clearing} onClick={() => { setOpen(false); setConfirmText('') }}>Cancel</Button>
            <Button id="confirm-clear-btn" variant="danger" className="flex-1" loading={clearing} disabled={confirmText !== 'DELETE'} onClick={clearData}><Trash2 size={15} className="mr-1.5" aria-hidden />Clear Everything</Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
