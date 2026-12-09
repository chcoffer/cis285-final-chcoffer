import { expenseFormSchema, groupFormSchema } from './schemas'

function byAmountExpense(amount: string, shares: string[]) {
  return {
    expenseDate: new Date('2026-09-01'),
    title: 'Dinner',
    amount,
    paidBy: 'a',
    splitMode: 'BY_AMOUNT',
    saveDefaultSplittingOptions: false,
    isReimbursement: false,
    paidFor: shares.map((shares, i) => ({ participant: `p${i}`, shares })),
  }
}

function issueMessages(input: unknown): string[] {
  const result = expenseFormSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map((i) => i.message)
}

describe('groupFormSchema monthly budget', () => {
  const group = {
    name: 'Group',
    currency: '$',
    currencyCode: 'USD',
    participants: [{ name: 'Alex' }],
  }

  it('converts an integer string to the persisted minor-unit amount', () => {
    expect(
      groupFormSchema.parse({ ...group, monthlyBudgetAmount: '25000' })
        .monthlyBudgetAmount,
    ).toBe(25000)
  })

  it('allows clearing the budget', () => {
    expect(
      groupFormSchema.parse({ ...group, monthlyBudgetAmount: '' })
        .monthlyBudgetAmount,
    ).toBeNull()
  })

  it.each([0, -1, 1.5, '1.5', 'not-a-number', 10_000_000_01])(
    'rejects invalid monthly budget amount %s',
    (monthlyBudgetAmount) => {
      expect(
        groupFormSchema.safeParse({ ...group, monthlyBudgetAmount }).success,
      ).toBe(false)
    },
  )
})

describe('expenseFormSchema, split by amount', () => {
  it('accepts amounts that add up to the expense amount', () => {
    expect(
      issueMessages(
        byAmountExpense('524.34', [
          '110.11',
          '209.74',
          '104.87',
          '89.14',
          '10.48',
        ]),
      ),
    ).toEqual([])
  })

  it('rejects amounts one cent off', () => {
    expect(
      issueMessages(
        byAmountExpense('524.34', [
          '110.11',
          '209.74',
          '104.87',
          '89.14',
          '10.49',
        ]),
      ),
    ).toEqual(['amountSum'])
  })

  it('sums amounts typed with a decimal comma', () => {
    expect(
      issueMessages(byAmountExpense('100', ['50', '30', '20,00'])),
    ).toEqual([])
  })

  it('reports an emptied amount instead of throwing on it', () => {
    expect(issueMessages(byAmountExpense('100', ['60', '']))).toEqual([
      'noZeroShares',
      'amountSum',
    ])
  })
})
