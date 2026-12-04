import { PocketWiseState } from '../types'

const STORAGE_KEY = 'pocketwise_v0_state'
const CLOUD_IMPORT_CONSENT_KEY = 'pocketwise_v0_cloud_import_consent'

export function loadCloudImportConsent(): boolean {
  try {
    return window.localStorage.getItem(CLOUD_IMPORT_CONSENT_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveCloudImportConsent(consented: boolean): void {
  try {
    window.localStorage.setItem(
      CLOUD_IMPORT_CONSENT_KEY,
      consented ? 'true' : 'false'
    )
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Read-only inspection of any existing pre-cloud localStorage records.
 * Never creates, modifies, or deletes localStorage data.
 */
export function readLegacyLocalState(): PocketWiseState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<PocketWiseState>
    if (
      typeof parsed.monthlyBudget !== 'number' ||
      typeof parsed.savingsGoal !== 'number' ||
      !Array.isArray(parsed.expenses)
    ) {
      return null
    }
    return {
      monthlyBudget: parsed.monthlyBudget,
      savingsGoal: parsed.savingsGoal,
      expenses: parsed.expenses,
      isUsingDemoBudget: Boolean(parsed.isUsingDemoBudget),
    }
  } catch {
    return null
  }
}
