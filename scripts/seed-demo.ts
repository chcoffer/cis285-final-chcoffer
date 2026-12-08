import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'

const connectionString = process.env.POSTGRES_PRISMA_URL
if (!connectionString) {
  throw new Error('POSTGRES_PRISMA_URL must be set to seed the demo group.')
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
})

const groupId = 'final-demo'
const participants = [
  { id: 'final-demo-alex', name: 'Alex' },
  { id: 'final-demo-jamie', name: 'Jamie' },
  { id: 'final-demo-taylor', name: 'Taylor' },
]
const expenses = [
  { id: 'final-demo-expense-1', title: 'Groceries', amount: 9000 },
  { id: 'final-demo-expense-2', title: 'Dinner', amount: 7500 },
  { id: 'final-demo-expense-3', title: 'Weekend trip', amount: 6000 },
]

async function seedDemo() {
  const today = new Date()
  const expenseDate = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()),
  )

  await prisma.group.upsert({
    where: { id: groupId },
    create: {
      id: groupId,
      name: 'Monthly Budget Demo',
      currency: '$',
      currencyCode: 'USD',
      monthlyBudgetAmount: 20000,
    },
    update: {
      name: 'Monthly Budget Demo',
      currency: '$',
      currencyCode: 'USD',
      monthlyBudgetAmount: 20000,
    },
  })

  for (const participant of participants) {
    await prisma.participant.upsert({
      where: { id: participant.id },
      create: { ...participant, groupId },
      update: { ...participant, groupId },
    })
  }

  for (const [index, expense] of expenses.entries()) {
    const paidBy = participants[index % participants.length]
    const paidFor = participants.map(({ id }) => ({
      participantId: id,
      shares: 1,
    }))

    await prisma.expense.upsert({
      where: { id: expense.id },
      create: {
        ...expense,
        groupId,
        expenseDate,
        paidById: paidBy.id,
        paidFor: { createMany: { data: paidFor } },
      },
      update: {
        ...expense,
        groupId,
        expenseDate,
        paidById: paidBy.id,
        isReimbursement: false,
        paidFor: {
          deleteMany: {},
          createMany: { data: paidFor },
        },
      },
    })
  }

  console.log(
    `Seeded group "${groupId}" with a $200 budget and $225 in this month's expenses.`,
  )
}

seedDemo()
  .catch((error: unknown) => {
    console.error('Failed to seed the demo group:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
