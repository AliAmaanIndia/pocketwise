import { INITIAL_DEMO_STATE } from '../data/demoData'
import { PocketWiseState } from '../types'

const STORAGE_KEY = 'pocketwise_v0_state'

export function loadState(): PocketWiseState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return INITIAL_DEMO_STATE
    }
    const parsed = JSON.parse(raw) as Partial<PocketWiseState>
    if (
      typeof parsed.monthlyBudget !== 'number' ||
      typeof parsed.savingsGoal !== 'number' ||
      !Array.isArray(parsed.expenses)
    ) {
      return INITIAL_DEMO_STATE
    }
    return {
      monthlyBudget: parsed.monthlyBudget,
      savingsGoal: parsed.savingsGoal,
      expenses: parsed.expenses,
      isUsingDemoBudget: Boolean(parsed.isUsingDemoBudget),
    }
  } catch {
    return INITIAL_DEMO_STATE
  }
}

export function saveState(state: PocketWiseState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors gracefully
  }
}
