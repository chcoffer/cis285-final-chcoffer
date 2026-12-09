export function getMonthlyBudgetStatus(budget: number, spending: number) {
  if (!Number.isSafeInteger(budget) || budget <= 0)
    throw new RangeError('Monthly budget must be a positive whole amount.')
  if (!Number.isSafeInteger(spending))
    throw new RangeError('Monthly spending must be a whole amount.')

  const overage = Math.max(0, spending - budget)

  return {
    overBudget: overage > 0,
    remaining: Math.max(0, budget - spending),
    overage,
    progressPercent: Math.min((Math.max(spending, 0) / budget) * 100, 100),
    progressAmount: Math.min(Math.max(spending, 0), budget),
  }
}
