import { getMonthlyBudgetStatus } from './monthly-budget'

describe('getMonthlyBudgetStatus', () => {
  it('does not flag spending equal to the budget', () => {
    expect(getMonthlyBudgetStatus(20000, 20000)).toEqual({
      overBudget: false,
      remaining: 0,
      overage: 0,
      progressPercent: 100,
      progressAmount: 20000,
    })
  })

  it('reports the overage and caps progress at the budget', () => {
    expect(getMonthlyBudgetStatus(20000, 22500)).toEqual({
      overBudget: true,
      remaining: 0,
      overage: 2500,
      progressPercent: 100,
      progressAmount: 20000,
    })
  })

  it('reports the remaining amount below budget', () => {
    expect(getMonthlyBudgetStatus(20000, 12500)).toEqual({
      overBudget: false,
      remaining: 7500,
      overage: 0,
      progressPercent: 62.5,
      progressAmount: 12500,
    })
  })

  it('rejects invalid budgets and non-integer spending', () => {
    expect(() => getMonthlyBudgetStatus(0, 100)).toThrow(RangeError)
    expect(() => getMonthlyBudgetStatus(100, 1.5)).toThrow(RangeError)
  })
})
