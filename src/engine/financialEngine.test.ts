import { describe, expect, it } from 'vitest'
import {
  calculateBudgetAllocation,
  calculateBudgetUtilization,
  calculateCategoryBreakdown,
  calculateMonthlyTotal,
  calculateRemainingBudget,
  calculateRemainingSavings,
  calculateRequiredPeriodicSavings,
  calculateSavingsGoalProgress,
  calculateSpendSaveSplit,
  compareExpensePeriods,
  deductUpcomingEssentials,
  evaluatePurchaseAffordability,
  fromPaise,
  toPaise,
  validateMonetaryAmount,
} from './financialEngine'
import { Expense } from '../types'

const SAMPLE_EXPENSES: Expense[] = [
  { id: '1', amount: 350.25, category: 'Food', note: 'Lunch', date: '2026-12-01' },
  { id: '2', amount: 149.75, category: 'Travel', note: 'Metro', date: '2026-12-02' },
  { id: '3', amount: 500, category: 'Shopping', note: 'Books', date: '2026-12-03' },
  { id: '4', amount: 200, category: 'Food', note: 'Snacks', date: '2026-11-28' },
]

describe('Deterministic Financial Engine', () => {
  it('handles integer-paise arithmetic without IEEE-754 drift', () => {
    expect(fromPaise(toPaise(0.1) + toPaise(0.2))).toBe(0.3)
    expect(calculateMonthlyTotal(SAMPLE_EXPENSES, '2026-12')).toBe(1000)
    expect(calculateMonthlyTotal(SAMPLE_EXPENSES)).toBe(1200)
  })

  it('validates monetary inputs strictly', () => {
    expect(validateMonetaryAmount('250.50').valid).toBe(true)
    expect(validateMonetaryAmount('250.555').valid).toBe(false)
    expect(validateMonetaryAmount('12.3.4').valid).toBe(false)
    expect(validateMonetaryAmount('-50').valid).toBe(false)
    expect(validateMonetaryAmount('0').valid).toBe(false)
    expect(validateMonetaryAmount('0', { allowZero: true }).valid).toBe(true)
    expect(validateMonetaryAmount('1000001').valid).toBe(false)
  })

  // Scenario 1: Spend vs Save with essentials deduction and exact conservation
  it('computes ₹500 available, ₹150 essentials, 40/60 spend-save split with exact conservation', () => {
    const result = calculateSpendSaveSplit({
      availableAmount: 500,
      essentialsAmount: 150,
      spendPercent: 40,
    })

    expect(result.valid).toBe(true)
    expect(result.hasEssentialsDeficit).toBe(false)
    expect(result.discretionaryAmount).toBe(350)
    expect(result.spendAmount).toBe(140)
    expect(result.saveAmount).toBe(210)
    expect(result.essentialsAmount + result.spendAmount + result.saveAmount).toBe(500)
    expect(result.conservedTotal).toBe(500)
  })

  // Scenario 2: Odd decimal split conservation (no paise drift)
  it('preserves exact conservation on odd amounts like ₹333.33 at 33% spend', () => {
    const result = calculateSpendSaveSplit({
      availableAmount: 333.33,
      essentialsAmount: 100.11,
      spendPercent: 33,
    })

    expect(result.valid).toBe(true)
    expect(toPaise(result.essentialsAmount) + toPaise(result.spendAmount) + toPaise(result.saveAmount)).toBe(
      toPaise(333.33)
    )
    expect(result.conservedTotal).toBe(333.33)
  })

  // Scenario 3: Essentials exceed available amount
  it('detects essentials deficit cleanly without negative discretionary funds', () => {
    const ded = deductUpcomingEssentials(300, 450)
    expect(ded.hasDeficit).toBe(true)
    expect(ded.discretionaryAmount).toBe(0)
    expect(ded.deficitAmount).toBe(150)

    const split = calculateSpendSaveSplit({
      availableAmount: 300,
      essentialsAmount: 450,
      spendPercent: 50,
    })
    expect(split.hasEssentialsDeficit).toBe(true)
    expect(split.spendAmount).toBe(0)
    expect(split.saveAmount).toBe(0)
    expect(split.deficitAmount).toBe(150)
  })

  // Scenario 4: Affordability refuses to fabricate balances when missing context
  it('requires clarification when evaluating affordability without budget or available cash', () => {
    const res = evaluatePurchaseAffordability({ purchasePrice: 1200 })
    expect(res.status).toBe('needs_clarification')
    expect(res.missingFields).toContain('availableAmountOrMonthlyBudget')
    expect(res.usableBeforePurchase).toBeNull()
  })

  // Scenario 5: Affordability affordable / tight / unaffordable states
  it('evaluates affordable, tight, and unaffordable purchases accurately', () => {
    const affordable = evaluatePurchaseAffordability({
      purchasePrice: 400,
      monthlyBudget: 5000,
      spentSoFar: 1000,
      upcomingEssentials: 500,
      savingsGoalReserve: 1000,
    })
    expect(affordable.status).toBe('affordable')
    expect(affordable.usableBeforePurchase).toBe(3500)
    expect(affordable.remainingAfterPurchase).toBe(3100)
    expect(affordable.remainingAfterSavingsReserve).toBe(2100)

    const tight = evaluatePurchaseAffordability({
      purchasePrice: 1800,
      availableAmount: 2000,
      savingsGoalReserve: 500,
    })
    expect(tight.status).toBe('tight')
    expect(tight.remainingAfterPurchase).toBe(200)
    expect(tight.remainingAfterSavingsReserve).toBe(-300)

    const unaffordable = evaluatePurchaseAffordability({
      purchasePrice: 2500,
      availableAmount: 2000,
      upcomingEssentials: 400,
    })
    expect(unaffordable.status).toBe('unaffordable')
    expect(unaffordable.shortfall).toBe(900)
  })

  // Scenario 6: Budget utilization, approaching, exceeded, and no-budget states
  it('handles healthy, approaching, exceeded, and missing budget states', () => {
    expect(calculateRemainingBudget(null, 500).status).toBe('no_budget')
    expect(calculateRemainingBudget(0, 500).status).toBe('no_budget')

    const healthy = calculateRemainingBudget(5000, 2000)
    expect(healthy.status).toBe('healthy')
    expect(healthy.remaining).toBe(3000)
    expect(healthy.utilizationPercent).toBe(40)

    const approaching = calculateRemainingBudget(5000, 4200)
    expect(approaching.status).toBe('approaching')
    expect(approaching.utilizationPercent).toBe(84)

    const exceeded = calculateRemainingBudget(5000, 5650)
    expect(exceeded.status).toBe('exceeded')
    expect(exceeded.remaining).toBe(-650)
    expect(exceeded.overBudgetBy).toBe(650)
    expect(calculateBudgetUtilization(5000, 5650)).toBe(113)
  })

  // Scenario 7: Savings goal progress & completed goal
  it('tracks savings goal progress, remaining savings, and completed goals', () => {
    const inProgress = calculateSavingsGoalProgress(4000, 1500)
    expect(inProgress.status).toBe('in_progress')
    expect(inProgress.remainingAmount).toBe(2500)
    expect(inProgress.percentComplete).toBe(37.5)
    expect(calculateRemainingSavings(4000, 1500)).toBe(2500)

    const completed = calculateSavingsGoalProgress(2000, 2300)
    expect(completed.status).toBe('completed')
    expect(completed.remainingAmount).toBe(0)
    expect(completed.surplusAmount).toBe(300)
    expect(completed.percentComplete).toBe(100)
  })

  // Scenario 8: Periodic savings requirement rounds up safely
  it('calculates required weekly/monthly savings and never under-saves', () => {
    const plan = calculateRequiredPeriodicSavings({
      targetAmount: 1000,
      currentSaved: 200,
      periodsCount: 3,
      periodUnit: 'week',
    })
    expect(plan.status).toBe('planned')
    expect(plan.remainingToSave).toBe(800)
    expect(plan.requiredPerPeriod).toBe(266.67)
    expect(plan.projectedTotalAtRate).toBeGreaterThanOrEqual(1000)
  })

  // Scenario 9: Category breakdown & period comparison
  it('calculates category breakdown and compares expense periods accurately', () => {
    const breakdown = calculateCategoryBreakdown(SAMPLE_EXPENSES, 2000, '2026-12')
    const food = breakdown.find((c) => c.category === 'Food')
    expect(food?.amount).toBe(350.25)
    expect(food?.count).toBe(1)

    const dec = SAMPLE_EXPENSES.filter((e) => e.date.startsWith('2026-12'))
    const nov = SAMPLE_EXPENSES.filter((e) => e.date.startsWith('2026-11'))
    const cmp = compareExpensePeriods(dec, nov)
    expect(cmp.currentTotal).toBe(1000)
    expect(cmp.previousTotal).toBe(200)
    expect(cmp.delta).toBe(800)
    expect(cmp.direction).toBe('up')
    expect(cmp.percentChange).toBe(400)
  })

  // Scenario 10: Budget allocation 50/30/20 conservation & validation
  it('computes conserved budget allocation and rejects invalid percentages', () => {
    const alloc = calculateBudgetAllocation({
      totalBudget: 5000,
      essentialsPercent: 50,
      wantsPercent: 30,
      savingsPercent: 20,
    })
    expect(alloc.valid).toBe(true)
    expect(alloc.essentialsAmount).toBe(2500)
    expect(alloc.wantsAmount).toBe(1500)
    expect(alloc.savingsAmount).toBe(1000)
    expect(alloc.conservedTotal).toBe(5000)

    const bad = calculateBudgetAllocation({
      totalBudget: 5000,
      essentialsPercent: 60,
      wantsPercent: 30,
      savingsPercent: 20,
    })
    expect(bad.valid).toBe(false)
  })
})
