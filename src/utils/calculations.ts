import { CATEGORIES } from '../data/demoData'
import {
  CategoryBreakdownItem,
  Expense,
  FinancialSummary,
  SavingTip,
} from '../types'
import { formatINR } from './format'

export function calculateSummary(
  expenses: Expense[],
  monthlyBudget: number,
  savingsGoal: number
): FinancialSummary {
  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0)
  const remainingBalance = monthlyBudget - totalSpent
  const budgetUsedPercent =
    monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0
  const spendableBeforeGoal = remainingBalance - savingsGoal
  const isOverBudget = remainingBalance < 0
  const isSavingsGoalAtRisk = remainingBalance < savingsGoal

  const categoryBreakdown: CategoryBreakdownItem[] = CATEGORIES.map(
    (category) => {
      const matching = expenses.filter((e) => e.category === category)
      const amount = matching.reduce((sum, e) => sum + e.amount, 0)
      return {
        category,
        amount,
        count: matching.length,
        percentOfSpent: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        percentOfBudget:
          monthlyBudget > 0 ? (amount / monthlyBudget) * 100 : 0,
      }
    }
  )

  return {
    monthlyBudget,
    savingsGoal,
    totalSpent,
    remainingBalance,
    budgetUsedPercent,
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
        description: `You have your full ${formatINR(summary.monthlyBudget)} monthly budget available. Add your first expense to unlock category ratios and personalized saving calculations.`,
        metricLabel: '0% used',
        tone: 'teal',
      },
    ]
  }

  // 1. Top spending category insight
  const sortedCategories = [...summary.categoryBreakdown].sort(
    (a, b) => b.amount - a.amount
  )
  const top = sortedCategories[0]
  if (top && top.amount > 0) {
    const potentialSave = Math.round(top.amount * 0.2)
    tips.push({
      id: 'top-category',
      title: `${top.category} is your biggest expense driver`,
      description: `You have spent ${formatINR(top.amount)} on ${top.category}, which is ${top.percentOfSpent.toFixed(1)}% of your total spending. Trimming just 20% in ${top.category} would save you ${formatINR(potentialSave)} this month.`,
      metricLabel: `${top.percentOfSpent.toFixed(0)}% of spend`,
      tone: 'navy',
    })
  }

  // 2. Savings goal protection / gap calculation
  if (summary.savingsGoal > 0) {
    if (summary.isOverBudget) {
      const overBy = Math.abs(summary.remainingBalance)
      tips.push({
        id: 'over-budget',
        title: 'Monthly budget exceeded',
        description: `You are ${formatINR(overBy)} over your ${formatINR(summary.monthlyBudget)} budget, which puts your ${formatINR(summary.savingsGoal)} savings goal on hold. Pause non-essential purchases and review your highest category.`,
        metricLabel: `${formatINR(overBy)} over`,
        tone: 'rose',
      })
    } else if (summary.isSavingsGoalAtRisk) {
      const gap = summary.savingsGoal - summary.remainingBalance
      tips.push({
        id: 'goal-at-risk',
        title: 'Savings goal is currently at risk',
        description: `Your remaining balance (${formatINR(summary.remainingBalance)}) is ${formatINR(gap)} below your ${formatINR(summary.savingsGoal)} savings goal. Avoid further discretionary spending or adjust your goal realistically.`,
        metricLabel: `${formatINR(gap)} short`,
        tone: 'amber',
      })
    } else {
      tips.push({
        id: 'goal-on-track',
        title: 'Your savings goal is safely covered',
        description: `To keep your ${formatINR(summary.savingsGoal)} savings goal intact, treat ${formatINR(summary.spendableBeforeGoal)} as your safe spending limit for the rest of the month.`,
        metricLabel: `${formatINR(summary.spendableBeforeGoal)} safe to spend`,
        tone: 'teal',
      })
    }
  }

  // 3. Small-ticket UPI/daily purchase awareness (entries <= ₹300)
  const smallPurchases = expenses.filter((e) => e.amount <= 300)
  if (smallPurchases.length >= 2) {
    const smallTotal = smallPurchases.reduce((sum, e) => sum + e.amount, 0)
    const share =
      summary.totalSpent > 0
        ? Math.round((smallTotal / summary.totalSpent) * 100)
        : 0
    tips.push({
      id: 'small-purchases',
      title: 'Small purchases add up quickly',
      description: `${smallPurchases.length} of your ${expenses.length} entries are ₹300 or less, adding up to ${formatINR(smallTotal)} (${share}% of total spend). Setting a weekly cap for quick snacks or auto rides helps protect pocket money.`,
      metricLabel: `${smallPurchases.length} small entries`,
      tone: 'navy',
    })
  }

  // 4. Budget utilization pace
  const usedPct = summary.budgetUsedPercent
  if (!summary.isOverBudget) {
    const dailyOver10Days = Math.floor(
      Math.max(0, summary.spendableBeforeGoal) / 10
    )
    tips.push({
      id: 'budget-pace',
      title:
        usedPct >= 80
          ? 'Approaching your monthly budget limit'
          : 'Healthy budget pace so far',
      description:
        usedPct >= 80
          ? `You have used ${usedPct.toFixed(1)}% of your ${formatINR(summary.monthlyBudget)} budget with ${formatINR(summary.remainingBalance)} left. Stick to essential travel and food expenses.`
          : `You have used ${usedPct.toFixed(1)}% of your ${formatINR(summary.monthlyBudget)} budget. If you spread your safe-to-spend buffer across 10 days, that equals about ${formatINR(dailyOver10Days)}/day.`,
      metricLabel: `${usedPct.toFixed(0)}% budget used`,
      tone: usedPct >= 80 ? 'amber' : 'teal',
    })
  }

  return tips
}
