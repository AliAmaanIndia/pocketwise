export type Category = 'Food' | 'Travel' | 'Shopping' | 'Other'

export type AppScreen =
  | 'dashboard'
  | 'activity'
  | 'add-expense'
  | 'ask-pip'
  | 'profile'
  | 'budgets'
  | 'savings-goals'
  | 'insights'

export type AuthScreen =
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'reset-password'

export type Screen = AppScreen

export interface Expense {
  id: string
  amount: number
  category: Category
  note: string
  date: string // YYYY-MM-DD
  isDemo?: boolean
  legacyImportId?: string
}

export interface SavingsGoalItem {
  id: string
  targetAmount: number
  targetDate: string | null
  updatedAt: string
  title: string
  savedAmount: number
}

export interface PocketWiseState {
  monthlyBudget: number
  savingsGoal: number
  expenses: Expense[]
  isUsingDemoBudget: boolean
}

export interface CategoryBreakdownItem {
  category: Category
  amount: number
  count: number
  percentOfSpent: number
  percentOfBudget: number
}

export interface FinancialSummary {
  monthlyBudget: number
  savingsGoal: number
  totalSpent: number
  remainingBalance: number
  budgetUsedPercent: number
  spendableBeforeGoal: number
  isOverBudget: boolean
  isSavingsGoalAtRisk: boolean
  categoryBreakdown: CategoryBreakdownItem[]
}

export interface SavingTip {
  id: string
  title: string
  description: string
  metricLabel: string
  tone: 'teal' | 'navy' | 'amber' | 'rose'
}
