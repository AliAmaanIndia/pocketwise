import { Category, CategoryBreakdownItem, Expense } from '../types'

export const EXPENSE_CATEGORIES: readonly Category[] = [
  'Food',
  'Travel',
  'Shopping',
  'Other',
] as const

export const MAX_EXPENSE_AMOUNT = 1_000_000
export const MAX_BUDGET_AMOUNT = 10_000_000

/**
 * Converts a rupee amount into integer paise to prevent IEEE-754 float drift.
 */
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0
  return Math.round(amount * 100)
}

/**
 * Converts integer paise back to rupees with at most 2 decimal places.
 */
export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0
  return Math.round(paise) / 100
}

export interface MonetaryValidationResult {
  valid: boolean
  amount: number | null
  error?: string
}

export function validateMonetaryAmount(
  raw: string | number,
  options: {
    allowZero?: boolean
    max?: number
    fieldLabel?: string
  } = {}
): MonetaryValidationResult {
  const { allowZero = false, max = MAX_EXPENSE_AMOUNT, fieldLabel = 'Amount' } = options
  const str = typeof raw === 'number' ? String(raw) : raw.trim()

  if (!str) {
    return { valid: false, amount: null, error: `Please enter a valid ${fieldLabel.toLowerCase()}.` }
  }

  // Disallow multiple decimals, non-numeric characters, or >2 decimal places
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return {
      valid: false,
      amount: null,
      error: `${fieldLabel} must be a valid number with up to 2 decimal places.`,
    }
  }

  const parsed = Number(str)
  if (!Number.isFinite(parsed)) {
    return { valid: false, amount: null, error: `${fieldLabel} is not a valid number.` }
  }
  if (allowZero ? parsed < 0 : parsed <= 0) {
    return {
      valid: false,
      amount: null,
      error: allowZero
        ? `${fieldLabel} cannot be negative.`
        : `${fieldLabel} must be greater than ₹0.`,
    }
  }
  if (parsed > max) {
    return {
      valid: false,
      amount: null,
      error: `${fieldLabel} cannot exceed ₹${max.toLocaleString('en-IN')}.`,
    }
  }

  return { valid: true, amount: fromPaise(toPaise(parsed)) }
}

/**
 * Sums expenses (optionally filtered to a YYYY-MM month prefix) using exact paise arithmetic.
 */
export function calculateMonthlyTotal(
  expenses: readonly Expense[],
  monthPrefix?: string
): number {
  let totalPaise = 0
  for (const exp of expenses) {
    if (!Number.isFinite(exp.amount) || exp.amount < 0) continue
    if (monthPrefix && !exp.date.startsWith(monthPrefix)) continue
    totalPaise += toPaise(exp.amount)
  }
  return fromPaise(totalPaise)
}

export interface RemainingBudgetResult {
  status: 'no_budget' | 'healthy' | 'approaching' | 'exceeded'
  monthlyBudget: number
  totalSpent: number
  remaining: number
  overBudgetBy: number
  utilizationPercent: number
}

export function calculateRemainingBudget(
  monthlyBudget: number | null | undefined,
  totalSpent: number
): RemainingBudgetResult {
  const spentPaise = Math.max(0, toPaise(totalSpent))
  const safeSpent = fromPaise(spentPaise)

  if (
    monthlyBudget === null ||
    monthlyBudget === undefined ||
    !Number.isFinite(monthlyBudget) ||
    monthlyBudget <= 0
  ) {
    return {
      status: 'no_budget',
      monthlyBudget: 0,
      totalSpent: safeSpent,
      remaining: 0,
      overBudgetBy: 0,
      utilizationPercent: 0,
    }
  }

  const budgetPaise = toPaise(monthlyBudget)
  const diffPaise = budgetPaise - spentPaise
  const utilizationPercent =
    budgetPaise > 0 ? Math.round((spentPaise / budgetPaise) * 1000) / 10 : 0

  if (diffPaise < 0) {
    return {
      status: 'exceeded',
      monthlyBudget: fromPaise(budgetPaise),
      totalSpent: safeSpent,
      remaining: fromPaise(diffPaise),
      overBudgetBy: fromPaise(Math.abs(diffPaise)),
      utilizationPercent,
    }
  }

  return {
    status: utilizationPercent >= 80 ? 'approaching' : 'healthy',
    monthlyBudget: fromPaise(budgetPaise),
    totalSpent: safeSpent,
    remaining: fromPaise(diffPaise),
    overBudgetBy: 0,
    utilizationPercent,
  }
}

export function calculateBudgetUtilization(
  monthlyBudget: number | null | undefined,
  totalSpent: number
): number {
  return calculateRemainingBudget(monthlyBudget, totalSpent).utilizationPercent
}

export function calculateCategoryBreakdown(
  expenses: readonly Expense[],
  monthlyBudget = 0,
  monthPrefix?: string
): CategoryBreakdownItem[] {
  const filtered = monthPrefix
    ? expenses.filter((e) => e.date.startsWith(monthPrefix))
    : expenses

  const totalPaise = filtered.reduce(
    (sum, e) => sum + (Number.isFinite(e.amount) && e.amount > 0 ? toPaise(e.amount) : 0),
    0
  )
  const budgetPaise = monthlyBudget > 0 ? toPaise(monthlyBudget) : 0

  return EXPENSE_CATEGORIES.map((category) => {
    let catPaise = 0
    let count = 0
    for (const e of filtered) {
      if (e.category === category && Number.isFinite(e.amount) && e.amount > 0) {
        catPaise += toPaise(e.amount)
        count += 1
      }
    }
    return {
      category,
      amount: fromPaise(catPaise),
      count,
      percentOfSpent:
        totalPaise > 0 ? Math.round((catPaise / totalPaise) * 1000) / 10 : 0,
      percentOfBudget:
        budgetPaise > 0 ? Math.round((catPaise / budgetPaise) * 1000) / 10 : 0,
    }
  })
}

export interface PeriodComparisonResult {
  currentTotal: number
  previousTotal: number
  delta: number
  percentChange: number | null
  direction: 'up' | 'down' | 'flat' | 'no_baseline'
}

export function compareExpensePeriods(
  currentExpenses: readonly Expense[],
  previousExpenses: readonly Expense[]
): PeriodComparisonResult {
  const currentPaise = toPaise(calculateMonthlyTotal(currentExpenses))
  const previousPaise = toPaise(calculateMonthlyTotal(previousExpenses))
  const deltaPaise = currentPaise - previousPaise

  if (previousPaise === 0) {
    return {
      currentTotal: fromPaise(currentPaise),
      previousTotal: 0,
      delta: fromPaise(deltaPaise),
      percentChange: null,
      direction: currentPaise === 0 ? 'flat' : 'no_baseline',
    }
  }

  const percentChange = Math.round((deltaPaise / previousPaise) * 1000) / 10
  return {
    currentTotal: fromPaise(currentPaise),
    previousTotal: fromPaise(previousPaise),
    delta: fromPaise(deltaPaise),
    percentChange,
    direction: deltaPaise > 0 ? 'up' : deltaPaise < 0 ? 'down' : 'flat',
  }
}

export interface SavingsGoalProgressResult {
  status: 'no_goal' | 'in_progress' | 'completed'
  targetAmount: number
  savedAmount: number
  remainingAmount: number
  surplusAmount: number
  percentComplete: number
}

export function calculateSavingsGoalProgress(
  targetAmount: number,
  savedAmount: number
): SavingsGoalProgressResult {
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return {
      status: 'no_goal',
      targetAmount: 0,
      savedAmount: Math.max(0, fromPaise(toPaise(savedAmount))),
      remainingAmount: 0,
      surplusAmount: 0,
      percentComplete: 0,
    }
  }

  const targetPaise = toPaise(targetAmount)
  const savedPaise = Math.max(0, toPaise(savedAmount))
  const remainingPaise = Math.max(0, targetPaise - savedPaise)
  const surplusPaise = Math.max(0, savedPaise - targetPaise)
  const rawPct = Math.round((savedPaise / targetPaise) * 1000) / 10

  return {
    status: savedPaise >= targetPaise ? 'completed' : 'in_progress',
    targetAmount: fromPaise(targetPaise),
    savedAmount: fromPaise(savedPaise),
    remainingAmount: fromPaise(remainingPaise),
    surplusAmount: fromPaise(surplusPaise),
    percentComplete: Math.min(100, rawPct),
  }
}

export function calculateRemainingSavings(
  targetAmount: number,
  savedAmount: number
): number {
  return calculateSavingsGoalProgress(targetAmount, savedAmount).remainingAmount
}

export interface EssentialsDeductionResult {
  valid: boolean
  availableAmount: number
  essentialsAmount: number
  discretionaryAmount: number
  deficitAmount: number
  hasDeficit: boolean
}

export function deductUpcomingEssentials(
  availableAmount: number,
  essentialsAmount: number
): EssentialsDeductionResult {
  if (
    !Number.isFinite(availableAmount) ||
    availableAmount < 0 ||
    !Number.isFinite(essentialsAmount) ||
    essentialsAmount < 0
  ) {
    return {
      valid: false,
      availableAmount: 0,
      essentialsAmount: 0,
      discretionaryAmount: 0,
      deficitAmount: 0,
      hasDeficit: false,
    }
  }

  const availPaise = toPaise(availableAmount)
  const essPaise = toPaise(essentialsAmount)

  if (essPaise > availPaise) {
    return {
      valid: true,
      availableAmount: fromPaise(availPaise),
      essentialsAmount: fromPaise(essPaise),
      discretionaryAmount: 0,
      deficitAmount: fromPaise(essPaise - availPaise),
      hasDeficit: true,
    }
  }

  return {
    valid: true,
    availableAmount: fromPaise(availPaise),
    essentialsAmount: fromPaise(essPaise),
    discretionaryAmount: fromPaise(availPaise - essPaise),
    deficitAmount: 0,
    hasDeficit: false,
  }
}

export interface SpendSaveSplitInput {
  availableAmount: number
  essentialsAmount?: number
  spendPercent: number // 0 to 100 of discretionary amount
}

export interface SpendSaveSplitResult {
  valid: boolean
  hasEssentialsDeficit: boolean
  availableAmount: number
  essentialsAmount: number
  discretionaryAmount: number
  spendAmount: number
  saveAmount: number
  spendPercent: number
  savePercent: number
  deficitAmount: number
  conservedTotal: number
  error?: string
}

/**
 * Computes an exact spend vs. save split after setting aside essentials.
 * Guarantees: essentialsAmount + spendAmount + saveAmount === availableAmount (when no deficit).
 */
export function calculateSpendSaveSplit(
  input: SpendSaveSplitInput
): SpendSaveSplitResult {
  const { availableAmount, essentialsAmount = 0, spendPercent } = input

  if (!Number.isFinite(availableAmount) || availableAmount <= 0) {
    return {
      valid: false,
      hasEssentialsDeficit: false,
      availableAmount: 0,
      essentialsAmount: 0,
      discretionaryAmount: 0,
      spendAmount: 0,
      saveAmount: 0,
      spendPercent: 0,
      savePercent: 100,
      deficitAmount: 0,
      conservedTotal: 0,
      error: 'Available amount must be greater than ₹0.',
    }
  }

  if (!Number.isFinite(essentialsAmount) || essentialsAmount < 0) {
    return {
      valid: false,
      hasEssentialsDeficit: false,
      availableAmount: fromPaise(toPaise(availableAmount)),
      essentialsAmount: 0,
      discretionaryAmount: 0,
      spendAmount: 0,
      saveAmount: 0,
      spendPercent: 0,
      savePercent: 100,
      deficitAmount: 0,
      conservedTotal: 0,
      error: 'Upcoming essentials cannot be negative.',
    }
  }

  const clampedSpendPct = Math.max(
    0,
    Math.min(100, Number.isFinite(spendPercent) ? Math.round(spendPercent) : 50)
  )
  const savePct = 100 - clampedSpendPct

  const deduction = deductUpcomingEssentials(availableAmount, essentialsAmount)
  if (deduction.hasDeficit) {
    return {
      valid: true,
      hasEssentialsDeficit: true,
      availableAmount: deduction.availableAmount,
      essentialsAmount: deduction.essentialsAmount,
      discretionaryAmount: 0,
      spendAmount: 0,
      saveAmount: 0,
      spendPercent: clampedSpendPct,
      savePercent: savePct,
      deficitAmount: deduction.deficitAmount,
      conservedTotal: deduction.availableAmount,
    }
  }

  const discretionaryPaise = toPaise(deduction.discretionaryAmount)
  const spendPaise = Math.round((discretionaryPaise * clampedSpendPct) / 100)
  const savePaise = discretionaryPaise - spendPaise
  const essentialsPaise = toPaise(deduction.essentialsAmount)

  return {
    valid: true,
    hasEssentialsDeficit: false,
    availableAmount: deduction.availableAmount,
    essentialsAmount: deduction.essentialsAmount,
    discretionaryAmount: deduction.discretionaryAmount,
    spendAmount: fromPaise(spendPaise),
    saveAmount: fromPaise(savePaise),
    spendPercent: clampedSpendPct,
    savePercent: savePct,
    deficitAmount: 0,
    conservedTotal: fromPaise(essentialsPaise + spendPaise + savePaise),
  }
}

export interface AffordabilityInput {
  purchasePrice: number
  availableAmount?: number | null
  monthlyBudget?: number | null
  spentSoFar?: number | null
  upcomingEssentials?: number
  savingsGoalReserve?: number
}

export interface AffordabilityResult {
  status: 'invalid' | 'needs_clarification' | 'affordable' | 'tight' | 'unaffordable'
  purchasePrice: number
  usableBeforePurchase: number | null
  remainingAfterPurchase: number | null
  remainingAfterSavingsReserve: number | null
  shortfall: number
  missingFields: string[]
}

export function evaluatePurchaseAffordability(
  input: AffordabilityInput
): AffordabilityResult {
  const {
    purchasePrice,
    availableAmount,
    monthlyBudget,
    spentSoFar,
    upcomingEssentials = 0,
    savingsGoalReserve = 0,
  } = input

  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) {
    return {
      status: 'invalid',
      purchasePrice: 0,
      usableBeforePurchase: null,
      remainingAfterPurchase: null,
      remainingAfterSavingsReserve: null,
      shortfall: 0,
      missingFields: ['purchasePrice'],
    }
  }

  const pricePaise = toPaise(purchasePrice)
  const essentialsPaise = Math.max(0, toPaise(upcomingEssentials))
  const reservePaise = Math.max(0, toPaise(savingsGoalReserve))

  let startingPaise: number | null = null
  if (
    availableAmount !== null &&
    availableAmount !== undefined &&
    Number.isFinite(availableAmount) &&
    availableAmount >= 0
  ) {
    startingPaise = toPaise(availableAmount)
  } else if (
    monthlyBudget !== null &&
    monthlyBudget !== undefined &&
    Number.isFinite(monthlyBudget) &&
    monthlyBudget > 0
  ) {
    const spentPaise = Math.max(0, toPaise(spentSoFar ?? 0))
    startingPaise = toPaise(monthlyBudget) - spentPaise
  }

  if (startingPaise === null) {
    return {
      status: 'needs_clarification',
      purchasePrice: fromPaise(pricePaise),
      usableBeforePurchase: null,
      remainingAfterPurchase: null,
      remainingAfterSavingsReserve: null,
      shortfall: 0,
      missingFields: ['availableAmountOrMonthlyBudget'],
    }
  }

  const usablePaise = startingPaise - essentialsPaise
  const afterPurchasePaise = usablePaise - pricePaise
  const afterReservePaise = afterPurchasePaise - reservePaise

  if (afterPurchasePaise < 0) {
    return {
      status: 'unaffordable',
      purchasePrice: fromPaise(pricePaise),
      usableBeforePurchase: fromPaise(usablePaise),
      remainingAfterPurchase: fromPaise(afterPurchasePaise),
      remainingAfterSavingsReserve: fromPaise(afterReservePaise),
      shortfall: fromPaise(Math.abs(afterPurchasePaise)),
      missingFields: [],
    }
  }

  if (afterReservePaise < 0 || afterPurchasePaise < Math.round(usablePaise * 0.15)) {
    return {
      status: 'tight',
      purchasePrice: fromPaise(pricePaise),
      usableBeforePurchase: fromPaise(usablePaise),
      remainingAfterPurchase: fromPaise(afterPurchasePaise),
      remainingAfterSavingsReserve: fromPaise(afterReservePaise),
      shortfall: afterReservePaise < 0 ? fromPaise(Math.abs(afterReservePaise)) : 0,
      missingFields: [],
    }
  }

  return {
    status: 'affordable',
    purchasePrice: fromPaise(pricePaise),
    usableBeforePurchase: fromPaise(usablePaise),
    remainingAfterPurchase: fromPaise(afterPurchasePaise),
    remainingAfterSavingsReserve: fromPaise(afterReservePaise),
    shortfall: 0,
    missingFields: [],
  }
}

export interface PeriodicSavingsInput {
  targetAmount: number
  currentSaved?: number
  periodsCount: number
  periodUnit: 'day' | 'week' | 'month'
}

export interface PeriodicSavingsResult {
  status: 'invalid' | 'completed' | 'planned'
  targetAmount: number
  currentSaved: number
  remainingToSave: number
  periodsCount: number
  periodUnit: 'day' | 'week' | 'month'
  requiredPerPeriod: number
  projectedTotalAtRate: number
}

export function calculateRequiredPeriodicSavings(
  input: PeriodicSavingsInput
): PeriodicSavingsResult {
  const { targetAmount, currentSaved = 0, periodsCount, periodUnit } = input

  if (
    !Number.isFinite(targetAmount) ||
    targetAmount <= 0 ||
    !Number.isFinite(currentSaved) ||
    currentSaved < 0 ||
    !Number.isFinite(periodsCount) ||
    periodsCount <= 0
  ) {
    return {
      status: 'invalid',
      targetAmount: 0,
      currentSaved: 0,
      remainingToSave: 0,
      periodsCount: 0,
      periodUnit,
      requiredPerPeriod: 0,
      projectedTotalAtRate: 0,
    }
  }

  const targetPaise = toPaise(targetAmount)
  const savedPaise = toPaise(currentSaved)
  const remainingPaise = Math.max(0, targetPaise - savedPaise)
  const safePeriods = Math.max(1, Math.floor(periodsCount))

  if (remainingPaise === 0) {
    return {
      status: 'completed',
      targetAmount: fromPaise(targetPaise),
      currentSaved: fromPaise(savedPaise),
      remainingToSave: 0,
      periodsCount: safePeriods,
      periodUnit,
      requiredPerPeriod: 0,
      projectedTotalAtRate: fromPaise(savedPaise),
    }
  }

  // Round up to exact paisa so periodic contributions never leave the user short
  const perPeriodPaise = Math.ceil(remainingPaise / safePeriods)
  return {
    status: 'planned',
    targetAmount: fromPaise(targetPaise),
    currentSaved: fromPaise(savedPaise),
    remainingToSave: fromPaise(remainingPaise),
    periodsCount: safePeriods,
    periodUnit,
    requiredPerPeriod: fromPaise(perPeriodPaise),
    projectedTotalAtRate: fromPaise(savedPaise + perPeriodPaise * safePeriods),
  }
}

export interface BudgetAllocationInput {
  totalBudget: number
  essentialsPercent?: number
  wantsPercent?: number
  savingsPercent?: number
}

export interface BudgetAllocationResult {
  valid: boolean
  totalBudget: number
  essentialsAmount: number
  wantsAmount: number
  savingsAmount: number
  essentialsPercent: number
  wantsPercent: number
  savingsPercent: number
  conservedTotal: number
  error?: string
}

export function calculateBudgetAllocation(
  input: BudgetAllocationInput
): BudgetAllocationResult {
  const {
    totalBudget,
    essentialsPercent = 50,
    wantsPercent = 30,
    savingsPercent = 20,
  } = input

  if (!Number.isFinite(totalBudget) || totalBudget <= 0) {
    return {
      valid: false,
      totalBudget: 0,
      essentialsAmount: 0,
      wantsAmount: 0,
      savingsAmount: 0,
      essentialsPercent,
      wantsPercent,
      savingsPercent,
      conservedTotal: 0,
      error: 'Monthly budget must be greater than ₹0.',
    }
  }

  const sumPct = essentialsPercent + wantsPercent + savingsPercent
  if (Math.round(sumPct) !== 100 || essentialsPercent < 0 || wantsPercent < 0 || savingsPercent < 0) {
    return {
      valid: false,
      totalBudget: fromPaise(toPaise(totalBudget)),
      essentialsAmount: 0,
      wantsAmount: 0,
      savingsAmount: 0,
      essentialsPercent,
      wantsPercent,
      savingsPercent,
      conservedTotal: 0,
      error: 'Budget allocation percentages must be non-negative and sum to 100%.',
    }
  }

  const totalPaise = toPaise(totalBudget)
  const essPaise = Math.round((totalPaise * essentialsPercent) / 100)
  const wantsPaise = Math.round((totalPaise * wantsPercent) / 100)
  const savingsPaise = totalPaise - essPaise - wantsPaise

  return {
    valid: true,
    totalBudget: fromPaise(totalPaise),
    essentialsAmount: fromPaise(essPaise),
    wantsAmount: fromPaise(wantsPaise),
    savingsAmount: fromPaise(savingsPaise),
    essentialsPercent,
    wantsPercent,
    savingsPercent,
    conservedTotal: fromPaise(essPaise + wantsPaise + savingsPaise),
  }
}
