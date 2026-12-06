import {
  DEFAULT_PRIVACY_CONSENT,
  PipMessage,
  PipPrivacyConsent,
  PipSavedPlan,
} from './types'

interface UserPipSessionBucket {
  messages: PipMessage[]
  savedPlans: PipSavedPlan[]
  consent: PipPrivacyConsent
}

/**
 * Account-isolated in-memory store for Pip conversations, saved plans, and privacy toggles.
 * Deliberately NEVER writes private financial chat logs to plaintext localStorage on web.
 * Wiped immediately on logout or account switch.
 */
const userBuckets = new Map<string, UserPipSessionBucket>()

function getOrCreateBucket(userId: string): UserPipSessionBucket {
  let bucket = userBuckets.get(userId)
  if (!bucket) {
    bucket = {
      messages: [],
      savedPlans: [],
      consent: { ...DEFAULT_PRIVACY_CONSENT },
    }
    userBuckets.set(userId, bucket)
  }
  return bucket
}

export function getPipSessionState(userId: string): UserPipSessionBucket {
  const bucket = getOrCreateBucket(userId)
  return {
    messages: [...bucket.messages],
    savedPlans: [...bucket.savedPlans],
    consent: { ...bucket.consent },
  }
}

export function setPipMessages(userId: string, messages: PipMessage[]): void {
  const bucket = getOrCreateBucket(userId)
  bucket.messages = [...messages]
}

export function setPipConsent(
  userId: string,
  consent: PipPrivacyConsent
): void {
  const bucket = getOrCreateBucket(userId)
  bucket.consent = { ...consent }
}

export function savePipPlan(userId: string, plan: PipSavedPlan): PipSavedPlan[] {
  const bucket = getOrCreateBucket(userId)
  const existingIdx = bucket.savedPlans.findIndex((p) => p.id === plan.id)
  if (existingIdx >= 0) {
    bucket.savedPlans[existingIdx] = plan
  } else {
    bucket.savedPlans = [plan, ...bucket.savedPlans].slice(0, 20)
  }
  return [...bucket.savedPlans]
}

export function deletePipPlan(userId: string, planId: string): PipSavedPlan[] {
  const bucket = getOrCreateBucket(userId)
  bucket.savedPlans = bucket.savedPlans.filter((p) => p.id !== planId)
  return [...bucket.savedPlans]
}

export function clearUserPipHistory(userId: string): void {
  const bucket = userBuckets.get(userId)
  if (bucket) {
    bucket.messages = []
  }
}

export function clearUserPipAll(userId: string): void {
  userBuckets.delete(userId)
}

export function clearAllPipSessions(): void {
  userBuckets.clear()
}
