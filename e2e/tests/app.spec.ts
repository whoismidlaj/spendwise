import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.invalid`
const password = 'e2e-password-1'

test.beforeAll(async ({ request }) => {
  const response = await request.post('/api/register', { data: { name: 'E2E User', email, password } })
  expect(response.status()).toBe(201)
})

async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign In' }).click()
  try {
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 8_000 })
  } catch (error) {
    const recoverable = page.getByText('Sign-in did not complete. Please try again.')
    if (!(await recoverable.isVisible().catch(() => false))) throw error
    await page.reload()
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign In' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
  }
}

const navigate = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()

test.describe('primary navigation', () => {
  test('month switcher and dock slide their shared indicators without remounting', async ({ page }) => {
    await login(page)

    const monthTabs = page.getByRole('tablist', { name: 'Plan month' })
    const monthIndicator = monthTabs.locator('.segmented-indicator')
    await monthIndicator.evaluate(element => element.setAttribute('data-stays-mounted', 'month'))
    const monthStart = await monthIndicator.evaluate(element => getComputedStyle(element).transform)
    expect(await monthIndicator.evaluate(element => getComputedStyle(element).transitionDuration)).toContain('0.34s')
    await monthTabs.getByRole('tab', { name: 'Next month' }).click()
    await expect(monthTabs.getByRole('tab', { name: 'Next month' })).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => monthIndicator.getAttribute('data-stays-mounted')).toBe('month')
    await expect.poll(() => monthIndicator.evaluate(element => getComputedStyle(element).transform)).not.toBe(monthStart)

    const dockIndicator = page.getByRole('navigation', { name: 'Main' }).locator('.segmented-indicator')
    await dockIndicator.evaluate(element => element.setAttribute('data-stays-mounted', 'dock'))
    const dockStart = await dockIndicator.evaluate(element => getComputedStyle(element).transform)
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Payments' }).click()
    await expect(page).toHaveURL(/\/payments$/)
    await expect.poll(() => dockIndicator.getAttribute('data-stays-mounted')).toBe('dock')
    await expect.poll(() => dockIndicator.evaluate(element => getComputedStyle(element).transform)).not.toBe(dockStart)
    expect(await dockIndicator.evaluate(element => getComputedStyle(element).transitionDuration)).toContain('0.34s')
  })

  test('the four main areas open and show consistent names', async ({ page }) => {
    await login(page)
    for (const [name, url, heading] of [['Payments', /\/payments$/, 'Payments'], ['Accounts', /\/accounts/, 'Accounts'], ['Income', /\/income$/, 'Income'], ['Plan', /\/dashboard$/, 'Plan']] as const) {
      await navigate(page, name)
      await expect(page).toHaveURL(url)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    }
  })

  test('old routes redirect to their canonical destinations', async ({ page }) => {
    await login(page)
    await page.goto('/bills')
    await expect(page).toHaveURL(/\/payments$/)
    await page.goto('/debts')
    await expect(page).toHaveURL(/\/accounts\?section=loans$/)
    await page.goto('/transactions')
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('account sections live in the URL: refresh, back and shared links keep the selection', async ({ page }) => {
    await login(page)
    await page.goto('/accounts?section=recurring')
    await expect(page.getByRole('tab', { name: 'Recurring' })).toHaveAttribute('aria-selected', 'true')
    await page.reload()
    await expect(page.getByRole('tab', { name: 'Recurring' })).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('tab', { name: 'Loans & debts' }).click()
    await expect(page).toHaveURL(/section=loans/)
    await page.goBack()
    await expect(page.getByRole('tab', { name: 'Recurring' })).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('tab', { name: 'Recurring' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Loans & debts' })).toBeFocused()
  })

  test('Payments has no record-creation form', async ({ page }) => {
    await login(page)
    await page.goto('/payments')
    await expect(page.getByText('No payments this month')).toBeVisible()
    await expect(page.getByRole('button', { name: /^add/i })).toHaveCount(0)
  })
})

test.describe('end-to-end money flows', () => {
  test('everyday expense logging updates and restores the selected account balance', async ({ page }) => {
    await login(page)
    const result = await page.evaluate(async () => {
      const accountResponse = await fetch('/api/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'E2E Expense Account', type: 'CASH', balance: 1000 }) })
      const account = await accountResponse.json()
      const expenseBody = { name: 'E2E lunch', amount: 100, category: 'FOOD', date: new Date().toISOString().slice(0, 10), accountId: account.id }
      const created = await fetch('/api/transactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(expenseBody) })
      const afterCreate = await (await fetch('/api/accounts')).json()
      const updated = await fetch(`/api/transactions/${(await created.json()).id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...expenseBody, amount: 150 }) })
      const afterEdit = await (await fetch('/api/accounts')).json()
      const transaction = await updated.json()
      const deleted = await fetch(`/api/transactions/${transaction.id}`, { method: 'DELETE' })
      const afterDelete = await (await fetch('/api/accounts')).json()
      await fetch(`/api/accounts/${account.id}`, { method: 'DELETE' })
      const balance = (items: { id: string; balance: number }[]) => items.find(item => item.id === account.id)?.balance
      return { accountCreated: accountResponse.status, expenseCreated: created.status, expenseUpdated: updated.status, expenseDeleted: deleted.status, afterCreate: balance(afterCreate), afterEdit: balance(afterEdit), afterDelete: balance(afterDelete) }
    })
    expect(result).toEqual({ accountCreated: 201, expenseCreated: 201, expenseUpdated: 200, expenseDeleted: 200, afterCreate: 900, afterEdit: 850, afterDelete: 1000 })
  })

  test('card expenses update usage without changing the issued statement due', async ({ page }) => {
    await login(page)
    const result = await page.evaluate(async () => {
      const cardResponse = await fetch('/api/credit-cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'E2E Expense Card', bank: 'Test bank', type: 'CARD', totalLimit: 10000, usedLimit: 200, dueAmount: 100, expectedDue: 200, minimumDue: 25, dueDate: 15, statementDate: 1 }) })
      const card = await cardResponse.json()
      const expenseBody = { name: 'E2E card purchase', amount: 50, category: 'SHOPPING', date: new Date().toISOString().slice(0, 10), creditCardId: card.id }
      const created = await fetch('/api/transactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(expenseBody) })
      const afterCreate = (await (await fetch('/api/credit-cards')).json()).find((item: { id: string }) => item.id === card.id)
      const transaction = await created.json()
      const updated = await fetch(`/api/transactions/${transaction.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...expenseBody, amount: 75 }) })
      const afterEdit = (await (await fetch('/api/credit-cards')).json()).find((item: { id: string }) => item.id === card.id)
      const deleted = await fetch(`/api/transactions/${transaction.id}`, { method: 'DELETE' })
      const afterDelete = (await (await fetch('/api/credit-cards')).json()).find((item: { id: string }) => item.id === card.id)
      await fetch(`/api/credit-cards/${card.id}`, { method: 'DELETE' })
      return { cardCreated: cardResponse.status, expenseCreated: created.status, expenseUpdated: updated.status, expenseDeleted: deleted.status, createUsage: afterCreate.usedLimit, createExpected: afterCreate.expectedDue, createStatementDue: afterCreate.dueAmount, editUsage: afterEdit.usedLimit, editExpected: afterEdit.expectedDue, editStatementDue: afterEdit.dueAmount, deleteUsage: afterDelete.usedLimit, deleteExpected: afterDelete.expectedDue }
    })
    expect(result).toEqual({ cardCreated: 201, expenseCreated: 201, expenseUpdated: 200, expenseDeleted: 200, createUsage: 250, createExpected: 250, createStatementDue: 100, editUsage: 275, editExpected: 275, editStatementDue: 100, deleteUsage: 200, deleteExpected: 200 })
  })

  test('the expense form offers a credit card payment method', async ({ page }) => {
    await login(page)
    const card = await page.evaluate(async () => {
      const response = await fetch('/api/credit-cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'E2E UI Card', bank: 'Test bank', type: 'CARD', totalLimit: 1000, usedLimit: 0, dueAmount: 0, expectedDue: null, minimumDue: 0, dueDate: 15, statementDate: 1 }) })
      return response.json()
    })
    await page.goto('/expenses')
    await page.getByRole('button', { name: /^Add/ }).first().click()
    await page.getByLabel('What was it?').fill('E2E card coffee')
    await page.getByLabel('Amount').fill('25')
    await page.getByLabel('Payment method').selectOption(`card:${card.id}`)
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(page.getByText(/E2E UI Card/)).toBeVisible()
    const used = (await (await page.request.get('/api/credit-cards')).json()).find((item: { id: string }) => item.id === card.id).usedLimit
    expect(used).toBe(25)
    await page.getByRole('button', { name: 'Delete E2E card coffee' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByText('E2E card coffee')).toHaveCount(0)
    const restored = (await (await page.request.get('/api/credit-cards')).json()).find((item: { id: string }) => item.id === card.id).usedLimit
    expect(restored).toBe(0)
    await page.request.delete(`/api/credit-cards/${card.id}`)
  })

  test('everyday expenses can be added, edited and deleted from the mobile tracker', async ({ page }) => {
    await login(page)
    await page.goto('/expenses')
    await page.getByRole('button', { name: /^Add/ }).first().click()
    await page.getByLabel('What was it?').fill('E2E coffee')
    await page.getByLabel('Amount').fill('125.50')
    await page.getByLabel('Category').selectOption('FOOD')
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(page.getByText('E2E coffee')).toBeVisible()
    await page.getByRole('button', { name: 'Edit E2E coffee' }).click()
    await page.getByLabel('Amount').fill('130')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText(/−₹130\.00/)).toBeVisible()
    await page.getByRole('button', { name: 'Delete E2E coffee' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByText('E2E coffee')).toHaveCount(0)
  })

  test('recurring payment: add, see it in Payments, mark paid and unpaid', async ({ page }) => {
    await login(page)
    await page.goto('/accounts?section=banks')
    await page.getByRole('button', { name: 'Add account' }).click()
    await page.getByLabel('Account name').fill('E2E Bank')
    await page.getByLabel('Opening balance').fill('5000')
    await page.getByRole('button', { name: 'Add account', exact: true }).last().click()
    await expect(page.getByText('E2E Bank')).toBeVisible()

    await page.goto('/accounts?section=recurring')
    await page.getByRole('button', { name: 'Add recurring payment' }).click()
    await page.getByLabel('Payment name').fill('E2E Internet')
    await page.getByLabel('Amount').fill('700')
    await page.getByLabel('Due day').fill(String(new Date().getDate()))
    await page.getByRole('button', { name: 'Add payment' }).click()
    await expect(page.getByText('E2E Internet')).toBeVisible()

    await page.goto('/payments')
    await expect(page.getByText('E2E Internet')).toBeVisible()
    await page.getByRole('button', { name: 'Record payment for E2E Internet' }).click()
    await page.getByLabel('Paid from account').selectOption({ label: 'E2E Bank' })
    await page.getByRole('button', { name: 'Save payment', exact: true }).click()
    await expect(page.getByRole('heading', { name: /Paid/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mark E2E Internet unpaid' })).toBeVisible()
    await page.getByRole('button', { name: 'Mark E2E Internet unpaid' }).click()
    await page.getByRole('button', { name: 'Mark unpaid', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Record payment for E2E Internet' })).toBeVisible()
  })

  test('loan from a lender schedule shows principal and interest and can be paid', async ({ page }) => {
    await login(page)
    await page.goto('/accounts?section=loans')
    await page.getByRole('button', { name: 'Add loan or debt' }).click()
    await page.getByRole('radio', { name: 'Lender schedule' }).click()
    await page.getByLabel('Loan or lender name').fill('E2E Loan')
    await page.getByLabel('Original principal').fill('3000')
    const next = (months: number) => { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() + months); return d.toISOString().slice(0, 10) }
    await page.getByLabel('Paste from a spreadsheet').fill([`${next(1)}, 1100, 1000, 100`, `${next(2)}, 1050, 950, 100`, `${next(3)}, 1160, 1050, 110`].join('\n'))
    await page.getByRole('button', { name: 'Replace rows with pasted schedule' }).click()
    await expect(page.getByText('Installments (3)')).toBeVisible()
    await page.getByRole('button', { name: 'Add loan or debt' }).last().click()
    await expect(page.getByText('E2E Loan')).toBeVisible()
    await page.getByRole('button', { name: 'Details' }).click()
    await expect(page.getByText('Lender schedule').first()).toBeVisible()
    await expect(page.getByText('Future interest')).toBeVisible()
    await page.getByRole('button', { name: 'Mark installment 1 paid' }).click()
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(page.getByText('1 of 3 paid')).toBeVisible()
    await page.getByRole('button', { name: 'Undo installment 1' }).click()
    await page.getByRole('button', { name: 'Mark unpaid', exact: true }).click()
    await expect(page.getByText('0 of 3 paid')).toBeVisible()
  })

  test('a loan someone else pays back stays out of the total and tracks their money', async ({ page }) => {
    await login(page)
    await page.goto('/accounts?section=loans')
    await page.getByRole('button', { name: 'Add loan or debt' }).click()
    const form = page.getByRole('dialog', { name: 'Add loan or debt' })
    await form.getByLabel('Loan or lender name').fill('E2E Phone')
    await form.getByLabel('Original principal').fill('3600')
    await form.getByLabel('Regular EMI').fill('1200')
    await form.getByLabel('Term (months)').fill('3')
    await form.getByLabel('Someone else pays this back').check()
    await form.getByLabel('Who pays you back?').fill('E2E Friend')
    await form.getByRole('button', { name: 'Add loan or debt' }).click()
    await expect(page.getByText('For E2E Friend')).toBeVisible()

    await page.goto('/payments')
    const group = page.getByRole('region', { name: 'For others' })
    await expect(group.getByText('Waiting for E2E Friend · not in your total')).toBeVisible()
    await expect(page.getByText(/₹1,200.00 more for others/)).toBeVisible()
    await group.getByRole('button', { name: 'Record money received from E2E Friend for E2E Phone' }).click()
    const sheet = page.getByRole('dialog', { name: 'Money from E2E Friend' })
    await sheet.getByLabel('Received into').selectOption({ label: 'Already in my balance' })
    await sheet.getByRole('button', { name: 'Save money received' }).click()
    await expect(group.getByText('E2E Friend has paid you · not in your total')).toBeVisible()

    await page.goto('/income')
    await expect(page.getByText('Loans and bills others pay back')).toBeVisible()
    await page.getByRole('button', { name: /View money received for E2E Phone/ }).click()
    await page.getByRole('button', { name: 'Undo ₹1,200.00 received' }).click()
    await expect(page.getByRole('button', { name: /View money received for E2E Phone/ })).toHaveCount(0)
    await page.goto('/dashboard')
    await expect(page.getByText(/E2E Friend hasn.t paid you yet/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  })

  test('money owed can be edited, partially received, completed and reopened', async ({ page }) => {
    await login(page)
    await page.goto('/income')
    const owed = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Money owed to me' }) })
    await owed.getByRole('button', { name: 'Add' }).click()
    const form = page.getByRole('dialog', { name: 'Add money owed to me' })
    await form.getByLabel('Person or reason').fill('E2E Alice')
    await form.getByLabel('Total amount owed').fill('1000')
    await form.getByRole('button', { name: 'Add money owed' }).click()
    await expect(owed.getByText('E2E Alice')).toBeVisible()

    await owed.getByRole('button', { name: 'Edit E2E Alice' }).click()
    const edit = page.getByRole('dialog', { name: 'Edit money owed to me' })
    await edit.getByLabel('Total amount owed').fill('1500')
    await edit.getByRole('button', { name: 'Save changes' }).click()
    await expect(owed.getByText('₹1,500.00')).toBeVisible()

    await owed.getByRole('button', { name: 'Record received' }).click()
    const receive = page.getByRole('dialog', { name: 'Record money received' })
    await receive.getByLabel('Amount received').fill('500')
    await receive.getByRole('button', { name: 'Record received' }).click()
    await expect(owed.getByText('₹1,000.00')).toBeVisible()
    const deleteWithHistory = await page.evaluate(async () => {
      const debts = await (await fetch('/api/debts')).json()
      return (await fetch(`/api/debts/${debts.find((item: { name: string }) => item.name === 'E2E Alice').id}`, { method: 'DELETE' })).status
    })
    expect(deleteWithHistory).toBe(409)

    await owed.getByRole('button', { name: 'Edit E2E Alice' }).click()
    await edit.getByLabel('Total amount owed').fill('400')
    await edit.getByRole('button', { name: 'Save changes' }).click()
    await expect(edit.getByText('Total owed cannot be less than repayments already recorded')).toBeVisible()
    await edit.getByRole('button', { name: 'Close' }).click()

    await owed.getByRole('button', { name: 'Record received' }).click()
    await receive.getByRole('button', { name: 'Record received' }).click()
    await owed.getByRole('tab', { name: 'Received' }).click()
    await expect(owed.getByText('E2E Alice')).toBeVisible()
    await owed.getByRole('button', { name: 'History (2)' }).click()
    await page.getByRole('dialog', { name: 'E2E Alice · repayment history' }).getByRole('button', { name: 'Undo receipt of ₹1,000.00' }).click()
    await page.getByRole('dialog', { name: 'Undo received money?' }).getByRole('button', { name: 'Undo receipt' }).click()
    await owed.getByRole('tab', { name: 'Owed' }).click()
    await expect(owed.getByText('₹1,000.00')).toBeVisible()
    await owed.getByRole('button', { name: 'History (1)' }).click()
    await page.getByRole('dialog', { name: 'E2E Alice · repayment history' }).getByRole('button', { name: 'Undo receipt of ₹500.00' }).click()
    await page.getByRole('dialog', { name: 'Undo received money?' }).getByRole('button', { name: 'Undo receipt' }).click()
    await expect(owed.getByText('₹1,500.00')).toBeVisible()
    await owed.getByRole('button', { name: 'Delete E2E Alice' }).click()
    await page.getByRole('dialog', { name: 'Delete money owed?' }).getByRole('button', { name: 'Delete' }).click()
    await expect(owed.getByText('E2E Alice')).toHaveCount(0)
  })
})

test.describe('backup and restore', () => {
  test('restore shows a preview with counts before replacing data, then reports what was imported', async ({ page }) => {
    await login(page)
    await page.goto('/settings')
    await page.locator('#restore-file').setInputFiles(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'backup-v3.0.json'))
    const dialog = page.getByRole('dialog', { name: 'Replace your data with this backup?' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Backup version 3.0')).toBeVisible()
    await expect(dialog.getByText('Accounts')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.locator('#restore-file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"spendwise-backup","accounts":[') })
    await expect(page.getByText(/not valid JSON|cut off/)).toBeVisible()
    await page.locator('#restore-file').setInputFiles(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'backup-v3.0.json'))
    await page.getByRole('button', { name: 'Replace my data' }).click()
    await expect(page.getByText(/Backup restored successfully: 4 accounts, 3 cards/)).toBeVisible()
  })
})

test.describe('Ask Spendwise setup', () => {
  test('chat and provider settings require sign-in', async ({ page }) => {
    await page.goto('/ask')
    await expect(page).toHaveURL(/\/login\?callbackUrl=/)
    await page.goto('/settings/ai')
    await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  })

  test('chat stays read-only and prompts for provider setup before use', async ({ page }) => {
    await login(page)
    await page.goto('/ask')
    await expect(page.getByRole('heading', { name: 'A clearer money plan' })).toBeVisible()
    await expect(page.getByText('Connect your AI provider')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Recent chats' })).toBeVisible()
    const savedChat = await page.evaluate(async () => {
      const created = await fetch('/api/ai/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Can I save this month?' }) })
      const chat = await created.json()
      const list = await (await fetch('/api/ai/conversations')).json()
      const opened = await (await fetch(`/api/ai/conversations/${chat.id}`)).json()
      const removed = await fetch(`/api/ai/conversations/${chat.id}`, { method: 'DELETE' })
      return { created: created.status, listed: list.some((item: { id: string }) => item.id === chat.id), opened: opened.id === chat.id, deleted: removed.status }
    })
    expect(savedChat).toEqual({ created: 201, listed: true, opened: true, deleted: 200 })
    const result = await page.evaluate(async () => {
      const response = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Can I save this month?' }) })
      return { status: response.status, body: await response.json() }
    })
    expect(result.status).toBe(409)
    expect(result.body.error).toContain('Add a Gemini API key')
    await page.goto('/settings/ai')
    await page.getByLabel('Provider', { exact: true }).selectOption('OPENAI')
    await expect(page.getByLabel('Model')).toHaveValue('gpt-6.2-sol')
    await expect(page.getByLabel('OpenAI API key')).toBeVisible()
  })

  test('chat composer stays at the viewport bottom and recent chats use a sheet', async ({ page }) => {
    await login(page)
    await page.route('**/api/ai/settings', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ configured: true }) }))
    await page.goto('/ask')
    const composer = page.getByRole('textbox', { name: 'Ask a question about your plan' })
    await expect(composer).toBeVisible()
    const position = await composer.locator('xpath=ancestor::form').evaluate(element => {
      const rect = element.getBoundingClientRect()
      return { position: getComputedStyle(element).position, bottomGap: window.innerHeight - rect.bottom }
    })
    expect(position.position).toBe('fixed')
    expect(position.bottomGap).toBeLessThanOrEqual(12)
    await page.getByRole('button', { name: 'Recent chats' }).click()
    await expect(page.getByRole('dialog', { name: 'Recent chats' })).toBeVisible()
    await expect(page.getByText('No saved chats yet')).toBeVisible()
  })
})

test.describe('accessibility and responsive layout', () => {
  const pages = ['/login', '/register', '/dashboard', '/payments', '/accounts?section=banks', '/accounts?section=cards', '/accounts?section=recurring', '/accounts?section=loans', '/income', '/expenses', '/settings', '/ask', '/settings/ai']

  for (const url of pages) {
    test(`${url}: no horizontal overflow and no serious accessibility violations`, async ({ page }) => {
      await login(page)
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'page scrolls horizontally').toBeLessThanOrEqual(0)
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical')
      expect(serious.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
    })
  }

  for (const url of pages) {
    test(`${url}: dark mode has no serious accessibility violations`, async ({ page }) => {
      await login(page)
      await page.evaluate(() => localStorage.setItem('theme', 'dark'))
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).toHaveClass(/dark/)
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical')
      expect(serious.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
    })
  }

  test('sheets are dialogs: labelled, Escape closes, focus returns to the trigger, Tab stays inside', async ({ page }) => {
    await login(page)
    await page.goto('/accounts?section=banks')
    const trigger = page.getByRole('button', { name: 'Add account' })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Add account' })
    await expect(dialog).toBeVisible()
    for (let index = 0; index < 12; index++) {
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('every icon-only button has an accessible name', async ({ page }) => {
    await login(page)
    for (const url of ['/accounts?section=recurring', '/accounts?section=loans', '/accounts?section=cards', '/income']) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      const unnamed = await page.$$eval('button', buttons => buttons.filter(button => !(button.textContent || '').trim() && !button.getAttribute('aria-label') && !button.getAttribute('aria-labelledby')).length)
      expect(unnamed, url).toBe(0)
    }
  })
})
