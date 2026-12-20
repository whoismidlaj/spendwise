export const EXPENSE_CATEGORIES = [
  { id: 'FOOD', label: 'Food & groceries' },
  { id: 'TRANSPORT', label: 'Transport' },
  { id: 'HOME', label: 'Home & bills' },
  { id: 'HEALTH', label: 'Health' },
  { id: 'SHOPPING', label: 'Shopping' },
  { id: 'PERSONAL', label: 'Personal' },
  { id: 'OTHER', label: 'Other' },
] as const

export type ExpenseCategory = typeof EXPENSE_CATEGORIES[number]['id']
export const expenseCategoryLabel = (category: string) => EXPENSE_CATEGORIES.find(item => item.id === category)?.label ?? 'Other'

export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function expensePaymentMethod(value: string) {
  if (value.startsWith('account:')) return { accountId: value.slice('account:'.length), creditCardId: null }
  if (value.startsWith('card:')) return { accountId: null, creditCardId: value.slice('card:'.length) }
  return { accountId: null, creditCardId: null }
}
