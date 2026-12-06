import {
  calculateCategoryBreakdown,
  calculateMonthlyTotal,
  calculateRemainingBudget,
  calculateSavingsGoalProgress,
} from '../engine/financialEngine'
import { Expense } from '../types'
import { PipPrivacyConsent, PipSharedContext } from './types'

export interface PrivacyContextInput {
  consent: PipPrivacyConsent
  expenses: readonly Expense[]
  reportingMonthPrefix: string
  reportingMonthLabel: string
  monthlyBudget: number
  hasSavedBudget: boolean
  selectedGoal?: {
    title: string
    targetAmount: number
    savedAmount: number
    targetDate: string | null
  } | null
}

/**
 * Strictly constructs an anonymized, aggregated financial summary honoring explicit opt-in toggles.
 * NEVER includes user IDs, email addresses, display names, or raw transaction notes/rows.
 */
export function buildPrivacyFilteredContext(
  input: PrivacyContextInput
): PipSharedContext {
  const {
    consent,
    expenses,
    reportingMonthPrefix,
    reportingMonthLabel,
    monthlyBudget,
    hasSavedBudget,
    selectedGoal,
  } = input

  const monthExpenses = expenses.filter((e) =>
    e.date.startsWith(reportingMonthPrefix)
  )
  const totalSpent = calculateMonthlyTotal(monthExpenses)

  const context: PipSharedContext = {
    hasAnySharedData: false,
    reportingMonthLabel,
  }

  if (consent.shareMonthlySummary) {
    const breakdown = calculateCategoryBreakdown(monthExpenses, monthlyBudget)
    const sorted = [...breakdown].sort((a, b) => b.amount - a.amount)
    const top = sorted[0]
    const small = monthExpenses.filter((e) => e.amount <= 300)

    context.monthlySummary = {
      totalSpent,
      expenseCount: monthExpenses.length,
      topCategory: top && top.amount > 0 ? top.category : null,
      topCategoryAmount: top && top.amount > 0 ? top.amount : 0,
      smallPurchasesCount: small.length,
      smallPurchasesTotal: calculateMonthlyTotal(small),
    }
    context.hasAnySharedData = true
  }

  if (consent.shareBudgetSummary) {
    const budgetState = calculateRemainingBudget(
      hasSavedBudget ? monthlyBudget : null,
      totalSpent
    )
    context.budgetSummary = {
      hasSavedBudget,
      monthlyBudget: hasSavedBudget ? budgetState.monthlyBudget : 0,
      remainingBudget: hasSavedBudget ? budgetState.remaining : 0,
      utilizationPercent: budgetState.utilizationPercent,
      isOverBudget: budgetState.status === 'exceeded',
    }
    context.hasAnySharedData = true
  }

  if (consent.shareSelectedSavingsGoal && selectedGoal && selectedGoal.targetAmount > 0) {
    const progress = calculateSavingsGoalProgress(
      selectedGoal.targetAmount,
      selectedGoal.savedAmount
    )
    context.savingsGoalSummary = {
      goalTitle: selectedGoal.title.slice(0, 40),
      targetAmount: progress.targetAmount,
      savedAmount: progress.savedAmount,
      remainingAmount: progress.remainingAmount,
      targetDate: selectedGoal.targetDate,
    }
    context.hasAnySharedData = true
  }

  return context
}
