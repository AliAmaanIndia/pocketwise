import {
  ConversationMemoryState,
  createEmptyMemory,
} from './conversationMemory'
import {
  DEFAULT_PRIVACY_CONSENT,
  PipMessage,
  PipPrivacyConsent,
  PipSavedPlan,
} from './types'

export interface PipConversationThread {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: PipMessage[]
  memory: ConversationMemoryState
}

export interface UserPipSessionBucket {
  threads: PipConversationThread[]
  activeThreadId: string
  savedPlans: PipSavedPlan[]
  consent: PipPrivacyConsent
  selectedModelId: string
}

/**
 * Account-isolated in-memory store for Pip multi-conversation threads, structured memory,
 * saved plans, and privacy toggles.
 *
 * Security note:
 * - Deliberately NEVER writes private financial chat logs to plaintext web localStorage.
 * - Strictly isolated by authenticated Supabase userId and wiped immediately on logout
 *   or account switch.
 */
const userBuckets = new Map<string, UserPipSessionBucket>()

function createThread(title = 'New conversation'): PipConversationThread {
  const now = Date.now()
  return {
    id: `thread-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
    memory: createEmptyMemory(),
  }
}

function getOrCreateBucket(userId: string): UserPipSessionBucket {
  let bucket = userBuckets.get(userId)
  if (!bucket) {
    const initial = createThread()
    bucket = {
      threads: [initial],
      activeThreadId: initial.id,
      savedPlans: [],
      consent: { ...DEFAULT_PRIVACY_CONSENT },
      selectedModelId: 'qwen3.5-0.8b-litertlm',
    }
    userBuckets.set(userId, bucket)
  }
  return bucket
}

function getActiveThread(bucket: UserPipSessionBucket): PipConversationThread {
  const found = bucket.threads.find((t) => t.id === bucket.activeThreadId)
  if (found) return found
  if (bucket.threads.length === 0) {
    const fresh = createThread()
    bucket.threads = [fresh]
    bucket.activeThreadId = fresh.id
    return fresh
  }
  bucket.activeThreadId = bucket.threads[0].id
  return bucket.threads[0]
}

export function getPipSessionState(userId: string): {
  threads: PipConversationThread[]
  activeThreadId: string
  messages: PipMessage[]
  memory: ConversationMemoryState
  savedPlans: PipSavedPlan[]
  consent: PipPrivacyConsent
  selectedModelId: string
} {
  const bucket = getOrCreateBucket(userId)
  const active = getActiveThread(bucket)
  return {
    threads: bucket.threads.map((t) => ({
      ...t,
      messages: [...t.messages],
      memory: { ...t.memory },
    })),
    activeThreadId: active.id,
    messages: [...active.messages],
    memory: { ...active.memory },
    savedPlans: [...bucket.savedPlans],
    consent: { ...bucket.consent },
    selectedModelId: bucket.selectedModelId,
  }
}

export function createNewPipThread(userId: string): UserPipSessionBucket {
  const bucket = getOrCreateBucket(userId)
  const active = getActiveThread(bucket)
  if (active.messages.length === 0) {
    return bucket
  }
  const fresh = createThread()
  bucket.threads = [fresh, ...bucket.threads].slice(0, 20)
  bucket.activeThreadId = fresh.id
  return bucket
}

export function selectPipThread(userId: string, threadId: string): void {
  const bucket = getOrCreateBucket(userId)
  if (bucket.threads.some((t) => t.id === threadId)) {
    bucket.activeThreadId = threadId
  }
}

export function deletePipThread(userId: string, threadId: string): void {
  const bucket = getOrCreateBucket(userId)
  bucket.threads = bucket.threads.filter((t) => t.id !== threadId)
  if (bucket.threads.length === 0) {
    const fresh = createThread()
    bucket.threads = [fresh]
    bucket.activeThreadId = fresh.id
  } else if (bucket.activeThreadId === threadId) {
    bucket.activeThreadId = bucket.threads[0].id
  }
}

export function setPipMessages(
  userId: string,
  messages: PipMessage[],
  memory?: ConversationMemoryState
): void {
  const bucket = getOrCreateBucket(userId)
  const active = getActiveThread(bucket)
  active.messages = [...messages]
  active.updatedAt = Date.now()
  if (memory) {
    active.memory = { ...memory }
  }
  if (active.title === 'New conversation') {
    const firstUser = messages.find((m) => m.role === 'user' && m.text)
    if (firstUser?.text) {
      active.title =
        firstUser.text.length > 36
          ? `${firstUser.text.slice(0, 36)}…`
          : firstUser.text
    }
  }
}

export function setPipConsent(
  userId: string,
  consent: PipPrivacyConsent
): void {
  const bucket = getOrCreateBucket(userId)
  bucket.consent = { ...consent }
}

export function setSelectedLocalModelId(
  userId: string,
  modelId: string
): void {
  const bucket = getOrCreateBucket(userId)
  bucket.selectedModelId = modelId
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
    const fresh = createThread()
    bucket.threads = [fresh]
    bucket.activeThreadId = fresh.id
  }
}

export function clearUserPipAll(userId: string): void {
  userBuckets.delete(userId)
}

export function clearAllPipSessions(): void {
  userBuckets.clear()
}
