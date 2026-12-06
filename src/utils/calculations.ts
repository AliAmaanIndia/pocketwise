import {
  calculateCategoryBreakdown,
  calculateMonthlyTotal,
  calculateRemainingBudget,
  fromPaise,
  toPaise,
} from '../engine/financialEngine'
import { Expense, FinancialSummary, SavingTip } from '../types'
import { formatINR } from './format'

export function calculateSummary(
  expenses: Expense[],
  monthlyBudget: number,
  savingsGoal: number,
  monthPrefix?: string
): FinancialSummary {
  const totalSpent = calculateMonthlyTotal(expenses, monthPrefix)
  const budgetState = calculateRemainingBudget(monthlyBudget, totalSpent)
  const remainingBalance =
    budgetState.status === 'no_budget'
      ? fromPaise(-toPaise(totalSpent))
      : budgetState.remaining
  const spendableBeforeGoal = fromPaise(
    toPaise(remainingBalance) - toPaise(savingsGoal)
  )
  const isOverBudget =
    budgetState.status === 'exceeded' ||
    (budgetState.status !== 'no_budget' && remainingBalance < 0)
  const isSavingsGoalAtRisk =
    savingsGoal > 0 && remainingBalance < savingsGoal

  const categoryBreakdown = calculateCategoryBreakdown(
    expenses,
    monthlyBudget,
    monthPrefix
  )

  return {
    monthlyBudget,
    savingsGoal,
    totalSpent,
    remainingBalance,
    budgetUsedPercent: budgetState.utilizationPercent,
    spendableBeforeGoal,
    isOverBudget,
    isSavingsGoalAtRisk,
    categoryBreakdown,
  }
}

export function generateSavingTips(
  summary: FinancialSummary,
  expenses: Expense[]
): SavingTip[] {
  const tips: SavingTip[] = []

  if (expenses.length === 0) {
    return [
      {
        id: 'empty-start',
        title: 'Start logging small daily UPI & cash spends',
        description:
          summary.monthlyBudget > 0
            ? `You have your full ${formatINR(summary.monthlyBudget)} monthly budget available. Add your first expense to unlock category ratios and personalized insights.`
            : 'Set a monthly budget and add your first expense to unlock clear spending ratios and personalized insights.',
        metricLabel: '0% used',
        tone: 'teal',
      },
    ]
  }

  const sortedCategories = [...summary.categoryBreakdown].sort(
    (a, b) => b.amount - a.amount
  )
  const top = sortedCategories[0]
  if (top && top.amount > 0) {
    const potentialSave = Math.round(top.amount * 0.2)
    tips.push({
      id: 'top-category',
      title: `${top.category} is your biggest expense driver`,
      description: `You spent ${formatINR(top.amount)} on ${top.category} (${top.percentOfSpent.toFixed(1)}% of this period). Trimming 20% in ${top.category} frees up about ${formatINR(potentialSave)}.`,
      metricLabel: `${top.percentOfSpent.toFixed(0)}% of spend`,
      tone: 'navy',
    })
  }

  if (summary.monthlyBudget > 0 && summary.savingsGoal > 0) {
    if (summary.isOverBudget) {
      const overBy = Math.abs(summary.remainingBalance)
      tips.push({
        id: 'over-budget',
        title: 'Monthly budget exceeded',
        description: `You are ${formatINR(overBy)} over your ${formatINR(summary.monthlyBudget)} budget. Let's pause non-essential purchases and review your highest category together.`,
        metricLabel: `${formatINR(overBy)} over`,
        tone: 'rose',
      })
    } else if (summary.isSavingsGoalAtRisk) {
      const gap = fromPaise(
        toPaise(summary.savingsGoal) - toPaise(summary.remainingBalance)
      )
      tips.push({
        id: 'goal-at-risk',
        title: 'Savings target needs a gentle cushion',
        description: `Your remaining monthly budget (${formatINR(summary.remainingBalance)}) is ${formatINR(gap)} below your ${formatINR(summary.savingsGoal)} goal. Keeping discretionary spends light will help close the gap.`,
        metricLabel: `${formatINR(gap)} short`,
        tone: 'amber',
      })
    } else {
      tips.push({
        id: 'goal-on-track',
        title: 'Savings target is comfortably covered',
        description: `To keep your ${formatINR(summary.savingsGoal)} target intact, treat ${formatINR(summary.spendableBeforeGoal)} as your safe spending cushion for the rest of the month.`,
        metricLabel: `${formatINR(summary.spendableBeforeGoal)} cushion`,
        tone: 'teal',
      })
    }
  }

  const smallPurchases = expenses.filter((e) => e.amount <= 300)
  if (smallPurchases.length >= 2) {
    const smallTotal = calculateMonthlyTotal(smallPurchases)
    const share =
      summary.totalSpent > 0
        ? Math.round((smallTotal / summary.totalSpent) * 100)
        : 0
    tips.push({
      id: 'small-purchases',
      title: 'Small daily spends add up quietly',
      description: `${smallPurchases.length} of your ${expenses.length} entries are ₹300 or less, totaling ${formatINR(smallTotal)} (${share}% of spend). A gentle weekly snack or ride cap makes a big difference.`,
      metricLabel: `${smallPurchases.length} small entries`,
      tone: 'navy',
    })
  }

  if (summary.monthlyBudget > 0 && !summary.isOverBudget) {
    const usedPct = summary.budgetUsedPercent
    const dailyOver10Days = Math.floor(
      Math.max(0, summary.spendableBeforeGoal) / 10
    )
    tips.push({
      id: 'budget-pace',
      title:
        usedPct >= 80
          ? 'Approaching your monthly budget limit'
          : 'Steady, healthy budget pace',
      description:
        usedPct >= 80
          ? `You used ${usedPct.toFixed(1)}% of your ${formatINR(summary.monthlyBudget)} budget with ${formatINR(summary.remainingBalance)} left. Focus on essentials first.`
          : `You used ${usedPct.toFixed(1)}% of your ${formatINR(summary.monthlyBudget)} budget. Spreading your safe buffer across 10 days gives roughly ${formatINR(dailyOver10Days)}/day.`,
      metricLabel: `${usedPct.toFixed(0)}% used`,
      tone: usedPct >= 80 ? 'amber' : 'teal',
    })
  }

  return tips
}
