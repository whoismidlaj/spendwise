import type { Prisma } from '@prisma/client'

// Card purchases affect current usage and any manual expected-use estimate.
// Statement due and minimum due remain untouched until a statement is recorded.
export async function changeCardExpenseUsage(tx: Prisma.TransactionClient, userId: string, cardId: string, amount: number, reverse = false) {
  const card = await tx.creditCard.findFirst({ where: { id: cardId, userId } })
  if (!card) throw new Error('The linked card is no longer available')
  const currentUsed = Number(card.usedLimit)
  const expectedDue = card.expectedDue === null ? null : Number(card.expectedDue)
  const direction = reverse ? -1 : 1
  await tx.creditCard.update({
    where: { id: cardId },
    data: {
      usedLimit: Math.max(0, currentUsed + amount * direction),
      ...(expectedDue !== null ? { expectedDue: Math.max(0, expectedDue + amount * direction) } : {}),
    },
  })
}
