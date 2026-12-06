import {
  calculateBudgetAllocation,
  calculateRemainingBudget,
  calculateRequiredPeriodicSavings,
  calculateSpendSaveSplit,
  evaluatePurchaseAffordability,
} from '../../engine/financialEngine'
import { PipSharedContext } from '../types'

export type ControlledToolName =
  | 'getBudgetSummary'
  | 'getSpendingSummary'
  | 'getSavingsGoalSummary'
  | 'calculateAffordability'
  | 'calculateSpendSaveAllocation'
  | 'calculateSavingsPlan'
  | 'compareBudgetScenarios'
  | 'calculateRemainingBudget'

export const ALLOWED_CONTROLLED_TOOLS: ReadonlySet<ControlledToolName> = new Set([
  'getBudgetSummary',
  'getSpendingSummary',
  'getSavingsGoalSummary',
  'calculateAffordability',
  'calculateSpendSaveAllocation',
  'calculateSavingsPlan',
  'compareBudgetScenarios',
  'calculateRemainingBudget',
])

export interface ControlledToolResult<T = unknown> {
  ok: boolean
  tool: string
  consentDenied?: boolean
  error?: string
  data?: T
}

export interface SpendSaveScenarioOption {
  id: 'save_first' | 'balanced' | 'flexible'
  label: string
  spendPercent: number
  savePercent: number
  essentialsAmount: number
  spendAmount: number
  saveAmount: number
  tradeOff: string
}

function asFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val)
    if (Number.isFinite(n)) return n
  }
  return null
}

/**
 * Restricted, strictly typed, consent-enforced financial tool dispatcher.
 * - Never receives database credentials or executes SQL/arbitrary code.
 * - Never mutates Supabase records.
 * - All calculations delegate to PocketWise's integer-paise financialEngine.
 */
export function executeControlledTool(
  toolName: string,
  args: Record<string, unknown>,
  sharedContext: PipSharedContext
): ControlledToolResult {
  if (!ALLOWED_CONTROLLED_TOOLS.has(toolName as ControlledToolName)) {
    return {
      ok: false,
      tool: toolName,
      error: `Tool "${toolName}" is not on the allowlist.`,
    }
  }

  switch (toolName as ControlledToolName) {
    case 'getBudgetSummary': {
      if (!sharedContext.budgetSummary) {
        return {
          ok: false,
          tool: toolName,
          consentDenied: true,
          error:
            'Monthly budget summary is not shared with Pip. The user must explicitly opt in under Privacy settings.',
        }
      }
      return { ok: true, tool: toolName, data: sharedContext.budgetSummary }
    }

    case 'getSpendingSummary': {
      if (!sharedContext.monthlySummary) {
        return {
          ok: false,
          tool: toolName,
          consentDenied: true,
          error:
            'Monthly spending summary is not shared with Pip. The user must explicitly opt in under Privacy settings.',
        }
      }
      return { ok: true, tool: toolName, data: sharedContext.monthlySummary }
    }

    case 'getSavingsGoalSummary': {
      if (!sharedContext.savingsGoalSummary) {
        return {
          ok: false,
          tool: toolName,
          consentDenied: true,
          error:
            'Savings goal summary is not shared with Pip (or no goal is set). Opt in under Privacy settings.',
        }
      }
      return { ok: true, tool: toolName, data: sharedContext.savingsGoalSummary }
    }

    case 'calculateRemainingBudget': {
      const monthlyBudget = asFiniteNumber(args.monthlyBudget)
      const totalSpent = asFiniteNumber(args.totalSpent) ?? 0
      if (monthlyBudget === null || totalSpent < 0) {
        return {
          ok: false,
          tool: toolName,
          error: 'Valid monthlyBudget and non-negative totalSpent are required.',
        }
      }
      return {
        ok: true,
        tool: toolName,
        data: calculateRemainingBudget(monthlyBudget, totalSpent),
      }
    }

    case 'calculateAffordability': {
      const purchasePrice = asFiniteNumber(args.purchasePrice)
      if (purchasePrice === null || purchasePrice <= 0) {
        return {
          ok: false,
          tool: toolName,
          error: 'Positive purchasePrice is required.',
        }
      }
      const availableAmount = asFiniteNumber(args.availableAmount)
      const upcomingEssentials = Math.max(0, asFiniteNumber(args.upcomingEssentials) ?? 0)
      const savingsGoalReserve = Math.max(0, asFiniteNumber(args.savingsGoalReserve) ?? 0)
      const monthlyBudget =
        availableAmount === null && sharedContext.budgetSummary?.hasSavedBudget
          ? sharedContext.budgetSummary.monthlyBudget
          : asFiniteNumber(args.monthlyBudget)
      const spentSoFar =
        availableAmount === null && sharedContext.budgetSummary?.hasSavedBudget
          ? Math.max(
              0,
              sharedContext.budgetSummary.monthlyBudget -
                sharedContext.budgetSummary.remainingBudget
            )
          : asFiniteNumber(args.spentSoFar)

      return {
        ok: true,
        tool: toolName,
        data: evaluatePurchaseAffordability({
          purchasePrice,
          availableAmount,
          monthlyBudget,
          spentSoFar,
          upcomingEssentials,
          savingsGoalReserve,
        }),
      }
    }

    case 'calculateSpendSaveAllocation': {
      const availableAmount = asFiniteNumber(args.availableAmount)
      const essentialsAmount = Math.max(0, asFiniteNumber(args.essentialsAmount) ?? 0)
      const spendPercent = asFiniteNumber(args.spendPercent) ?? 40
      if (availableAmount === null || availableAmount <= 0) {
        return {
          ok: false,
          tool: toolName,
          error: 'Positive availableAmount is required.',
        }
      }
      return {
        ok: true,
        tool: toolName,
        data: calculateSpendSaveSplit({
          availableAmount,
          essentialsAmount,
          spendPercent,
        }),
      }
    }

    case 'calculateSavingsPlan': {
      const targetAmount = asFiniteNumber(args.targetAmount)
      const currentSaved = Math.max(0, asFiniteNumber(args.currentSaved) ?? 0)
      const periodsCount = asFiniteNumber(args.periodsCount) ?? 4
      const rawUnit = String(args.periodUnit ?? 'week')
      const periodUnit: 'day' | 'week' | 'month' =
        rawUnit === 'day' || rawUnit === 'month' ? rawUnit : 'week'
      if (targetAmount === null || targetAmount <= 0 || periodsCount <= 0) {
        return {
          ok: false,
          tool: toolName,
          error: 'Positive targetAmount and periodsCount are required.',
        }
      }
      return {
        ok: true,
        tool: toolName,
        data: calculateRequiredPeriodicSavings({
          targetAmount,
          currentSaved,
          periodsCount,
          periodUnit,
        }),
      }
    }

    case 'compareBudgetScenarios': {
      const mode = String(args.mode ?? 'spend_save')
      if (mode === 'monthly_budget') {
        const totalBudget = asFiniteNumber(args.totalBudget)
        if (totalBudget === null || totalBudget <= 0) {
          return {
            ok: false,
            tool: toolName,
            error: 'Positive totalBudget is required for budget scenario comparison.',
          }
        }
        return {
          ok: true,
          tool: toolName,
          data: {
            balanced: calculateBudgetAllocation({
              totalBudget,
              essentialsPercent: 50,
              wantsPercent: 30,
              savingsPercent: 20,
            }),
            studentSaver: calculateBudgetAllocation({
              totalBudget,
              essentialsPercent: 50,
              wantsPercent: 20,
              savingsPercent: 30,
            }),
            tightEssentials: calculateBudgetAllocation({
              totalBudget,
              essentialsPercent: 60,
              wantsPercent: 25,
              savingsPercent: 15,
            }),
          },
        }
      }

      const availableAmount = asFiniteNumber(args.availableAmount)
      const essentialsAmount = Math.max(0, asFiniteNumber(args.essentialsAmount) ?? 0)
      if (availableAmount === null || availableAmount <= 0) {
        return {
          ok: false,
          tool: toolName,
          error: 'Positive availableAmount is required for scenario comparison.',
        }
      }

      const saveFirst = calculateSpendSaveSplit({
        availableAmount,
        essentialsAmount,
        spendPercent: 25,
      })
      const balanced = calculateSpendSaveSplit({
        availableAmount,
        essentialsAmount,
        spendPercent: 40,
      })
      const flexible = calculateSpendSaveSplit({
        availableAmount,
        essentialsAmount,
        spendPercent: 60,
      })

      const options: SpendSaveScenarioOption[] = [
        {
          id: 'save_first',
          label: 'Save-First (25% / 75%)',
          spendPercent: saveFirst.spendPercent,
          savePercent: saveFirst.savePercent,
          essentialsAmount: saveFirst.essentialsAmount,
          spendAmount: saveFirst.spendAmount,
          saveAmount: saveFirst.saveAmount,
          tradeOff: 'Keeps hangout light while giving your savings the biggest boost.',
        },
        {
          id: 'balanced',
          label: 'Balanced (40% / 60%)',
          spendPercent: balanced.spendPercent,
          savePercent: balanced.savePercent,
          essentialsAmount: balanced.essentialsAmount,
          spendAmount: balanced.spendAmount,
          saveAmount: balanced.saveAmount,
          tradeOff: 'Lets you enjoy time out comfortably while still saving more than half.',
        },
        {
          id: 'flexible',
          label: 'Social-Heavy (60% / 40%)',
          spendPercent: flexible.spendPercent,
          savePercent: flexible.savePercent,
          essentialsAmount: flexible.essentialsAmount,
          spendAmount: flexible.spendAmount,
          saveAmount: flexible.saveAmount,
          tradeOff: 'More room for outings today, with a smaller cushion added to savings.',
        },
      ]

      return {
        ok: true,
        tool: toolName,
        data: {
          availableAmount: balanced.availableAmount,
          essentialsAmount: balanced.essentialsAmount,
          discretionaryAmount: balanced.discretionaryAmount,
          hasEssentialsDeficit: balanced.hasEssentialsDeficit,
          deficitAmount: balanced.deficitAmount,
          options,
        },
      }
    }
  }
}
