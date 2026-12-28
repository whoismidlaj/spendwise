import { z } from 'zod'

// EXCLUDE leaves the other person's share out of the user's totals.
// UNTIL_RECEIVED counts it until their money arrives.
export type CoverMode = 'EXCLUDE' | 'UNTIL_RECEIVED'
export type CoverReceipt = { id: string; amount: number; receivedDate: Date; accountId?: string | null }
export type Cover = {
  by: string
  mode: CoverMode
  share: number
  received: number
  outstanding: number
  receipts: CoverReceipt[]
}

export const coverFields = {
  coveredBy: z.string().trim().max(80).nullable().optional(),
  // Null means they cover the whole payment.
  coveredAmount: z.number().finite().positive().multipleOf(0.01).nullable().optional(),
  coverMode: z.enum(['EXCLUDE', 'UNTIL_RECEIVED']).optional(),
  // Payments due earlier are treated as already settled between the two people.
  coveredFrom: z.string().date().nullable().optional(),
}

type CoverInput = { coveredBy?: string | null; coveredAmount?: number | null; coverMode?: CoverMode; coveredFrom?: string | null }

// Database values for the cover fields; empty when the request does not mention them.
export function coverData(input: CoverInput, today: Date) {
  if (input.coveredBy === undefined) return {}
  if (!input.coveredBy) return { coveredBy: null, coveredAmount: null, coverMode: 'EXCLUDE', coveredFrom: null }
  const from = input.coveredFrom ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return { coveredBy: input.coveredBy, coveredAmount: input.coveredAmount ?? null, coverMode: input.coverMode ?? 'EXCLUDE', coveredFrom: new Date(from) }
}

// Monthly items are matched by month, so a changed due day keeps its receipts.
export const occurrenceKey = (occurrenceId: string) => /^\d{4}-\d{2}-\d{2}$/.test(occurrenceId) ? occurrenceId.slice(0, 7) : occurrenceId
