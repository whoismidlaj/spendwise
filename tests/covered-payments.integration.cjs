// Runs against DATABASE_URL using temporary users, removed after the test.
require('dotenv').config()
require('ts-node').register({ project: 'tsconfig.seed.json', transpileOnly: true })
const Module = require('node:module')
const path = require('node:path')
const originalResolve = Module._resolveFilename
Module._resolveFilename = function (name, ...rest) {
  return originalResolve.call(this, name.startsWith('@/') ? path.join(__dirname, '..', name.slice(2)) : name, ...rest)
}
let userId
const originalLoad = Module._load
Module._load = function (name, ...rest) {
  if (name === 'next-auth') return { getServerSession: async () => ({ user: { id: userId } }) }
  return originalLoad.call(this, name, ...rest)
}
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { NextRequest } = require('next/server')
const { prisma } = require('../lib/prisma')
const planRoute = require('../app/api/plan/route')
const obligationsRoute = require('../app/api/obligations/route')
const request = (body, method = 'POST') => new NextRequest('http://localhost/api/test', { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
const params = id => ({ params: Promise.resolve({ id }) })
async function json(response, status = 200) {
  const body = await response.json()
  assert.equal(response.status, status, JSON.stringify(body))
  return body
}
const balance = async id => Number((await prisma.account.findUnique({ where: { id } })).balance)
const debtPay = require('../app/api/debts/[id]/pay/route')
const planPay = require('../app/api/payment-plans/[id]/pay/route')
const debtsRoute = require('../app/api/debts/route')
const debtRoute = require('../app/api/debts/[id]/route')
const plansRoute = require('../app/api/payment-plans/route')
const reimbursements = require('../app/api/reimbursements/route')
const backupRoute = require('../app/api/backup/route')
const restoreRoute = require('../app/api/restore/route')
const { now: clock } = require('../lib/clock')
const { dateKey } = require('../lib/planning')

const get = async (route, query = '') => json(await route.GET(new NextRequest(`http://localhost/api/x${query}`)))
const forecast = async period => (await get(planRoute, `?period=${period}`)).summary
const receive = (body, status = 201) => reimbursements.POST(request(body)).then(response => json(response, status))
const NOW = clock()
const day = (offset, date) => dateKey(new Date(NOW.getFullYear(), NOW.getMonth() + offset, date, 12))
const monthOf = offset => day(offset, 1).slice(0, 7)
const checklist = offset => get(obligationsRoute, `?month=${monthOf(offset)}`)

async function withUser(work) {
  const user = await prisma.user.create({ data: { email: `test-cover-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.invalid`, password: 'unused' } })
  userId = user.id
  try { await work(await prisma.account.create({ data: { userId, name: 'Bank', balance: 10000 } })) } finally { await prisma.user.delete({ where: { id: user.id } }) }
}
test.after(() => prisma.$disconnect())

// Due next month, so the test does not depend on today's day of the month.
const phoneLoan = cover => ({
  name: 'Phone', type: 'LOAN', amount: 3000, isRecurring: true, paymentAmount: 1000, paymentDate: 2, totalInstallments: 3, startDate: day(1, 2), ...cover,
})

test('an excluded loan stays out of the totals, and money received early is never spendable', () => withUser(async account => {
  const loan = await json(await debtsRoute.POST(request(phoneLoan({ coveredBy: 'Friend', coveredFrom: day(1, 1) }))), 201)
  let list = await checklist(1)
  const [item] = list.items
  assert.deepEqual([item.amount, item.plannedAmount, item.cover.outstanding], [1000, 0, 1000])
  assert.deepEqual([list.summary.planned, list.summary.remaining, list.summary.forOthers], [0, 0, 1000])
  assert.equal((await forecast('month')).safeToSpend, 10000)
  assert.equal((await forecast('next')).safeToSpend, 10000)

  await receive({ key: item.key, amount: 1001, receivedDate: day(0, 1), accountId: account.id }, 400)
  await receive({ key: item.key, amount: 400, receivedDate: day(0, 1), accountId: account.id })
  const second = await receive({ key: item.key, amount: 600, receivedDate: day(0, 1), accountId: account.id })
  assert.equal(await balance(account.id), 11000)
  // This month, before the EMI is even due, and next month when it is.
  assert.equal((await forecast('month')).safeToSpend, 10000)
  assert.equal((await forecast('month')).heldForOthers, 1000)
  assert.equal((await forecast('next')).safeToSpend, 10000)
  assert.equal((await prisma.transaction.findMany({ where: { userId } })).every(row => row.type === 'TRANSFER'), true)

  await json(await debtPay.POST(request({ amount: 1000, installmentNumber: 1, accountId: account.id }), params(loan.id)))
  assert.equal(await balance(account.id), 10000)
  assert.equal((await forecast('month')).safeToSpend, 10000)
  list = await checklist(1)
  assert.equal(list.items[0].status, 'PAID')

  await json(await reimbursements.DELETE(request({ id: second.id }, 'DELETE')))
  assert.equal(await balance(account.id), 9400)
  const [owed] = await get(reimbursements)
  // The lender has been paid, so the missing 600 is owed now; two EMIs are still to come.
  assert.deepEqual([owed.by, owed.owedNow, owed.stillToCome], ['Friend', 600, 2000])
}))

test('a loan counted until paid leaves the total only once money arrives', () => withUser(async account => {
  await json(await debtsRoute.POST(request(phoneLoan({ coveredBy: 'Friend', coveredFrom: day(1, 1), coverMode: 'UNTIL_RECEIVED' }))), 201)
  const [item] = (await checklist(1)).items
  assert.equal(item.plannedAmount, 1000)
  assert.equal((await forecast('next')).safeToSpend, 9000)
  await receive({ key: item.key, amount: 1000, receivedDate: day(0, 1), accountId: account.id })
  assert.equal((await checklist(1)).items[0].plannedAmount, 0)
  assert.equal((await forecast('next')).safeToSpend, 10000)
}))

test('a shared recurring payment counts only the user\'s part and survives backup and restore', () => withUser(async account => {
  const plan = await json(await plansRoute.POST(request({ name: 'Internet', type: 'UTILITY', amount: 900, dueDay: 5, startDate: day(1, 1), coveredBy: 'Flatmate', coveredAmount: 300, coveredFrom: day(1, 1) })), 201)
  const [item] = (await checklist(1)).items
  assert.deepEqual([item.amount, item.plannedAmount, item.cover.share], [900, 600, 300])
  assert.equal((await forecast('next')).requiredPayments, 600)
  await receive({ key: item.key, amount: 100, receivedDate: day(0, 1), accountId: account.id })
  assert.equal((await forecast('next')).requiredPayments, 700)
  assert.equal((await forecast('next')).safeToSpend, 9400)

  const backup = await (await backupRoute.GET()).json()
  await json(await restoreRoute.POST(request(backup)))
  const [restored] = (await checklist(1)).items
  assert.deepEqual([restored.cover.by, restored.cover.share, restored.cover.received, restored.cover.outstanding], ['Flatmate', 300, 100, 200])
  assert.equal((await forecast('next')).safeToSpend, 9400)
  await json(await reimbursements.DELETE(request({ id: restored.cover.receipts[0].id }, 'DELETE')))
  assert.equal(await balance(account.id), 10000)
  assert.equal(await prisma.transaction.count({ where: { userId } }), 0)

  // A 3.2 file has no cover fields and restores as the user's own.
  const older = { ...backup, version: '3.2', paymentPlans: backup.paymentPlans.map(({ coveredBy, coveredAmount, coverMode, coveredFrom, reimbursements: _, ...rest }) => rest) }
  await json(await restoreRoute.POST(request(older)))
  assert.equal((await checklist(1)).items[0].cover, undefined)
  assert.equal((await planPay.POST(request({ dueDate: item.dueDate.slice(0, 10), amount: 900, balanceAlreadyUpdated: true }), params(plan.id))).status, 200)
}))

test('payments before the start date are settled, other users cannot touch receipts, and cover can be removed', () => withUser(async account => {
  const loan = await json(await debtsRoute.POST(request(phoneLoan({ coveredBy: 'Friend', coveredFrom: day(2, 1) }))), 201)
  assert.equal((await checklist(1)).items[0].cover, undefined)
  const [item] = (await checklist(2)).items.filter(row => row.cover)
  const receipt = await receive({ key: item.key, amount: 1000, receivedDate: day(0, 1), accountId: account.id })
  const owner = userId
  const stranger = await prisma.user.create({ data: { email: `test-cover-x-${Date.now()}@example.invalid`, password: 'unused' } })
  try {
    userId = stranger.id
    await json(await reimbursements.DELETE(request({ id: receipt.id }, 'DELETE')), 404)
    await receive({ key: item.key, amount: 1, receivedDate: day(0, 1) }, 404)
  } finally { userId = owner; await prisma.user.delete({ where: { id: stranger.id } }) }
  // An unrelated edit keeps the cover; an explicit null removes it.
  await json(await debtRoute.PATCH(request({ name: 'Phone 2' }, 'PATCH'), params(loan.id)))
  assert.equal((await prisma.debt.findUnique({ where: { id: loan.id } })).coveredBy, 'Friend')
  await json(await debtRoute.PATCH(request({ coveredBy: null }, 'PATCH'), params(loan.id)))
  assert.deepEqual(await get(reimbursements), [])
}))
