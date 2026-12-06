import { PipExpression } from '../components/pip/PipCharacter'
import { ConversationMemoryState } from './conversationMemory'

export type PipStarterId =
  | 'afford'
  | 'split'
  | 'goal'
  | 'spending'
  | 'budget'
  | 'talk'

export type PipBlockType =
  | 'text'
  | 'clarifying_question'
  | 'single_choice'
  | 'monetary_comparison'
  | 'spend_save_slider'
  | 'budget_breakdown'
  | 'savings_progress'
  | 'calculation_result'
  | 'proposed_plan'
  | 'missing_info_warning'
  | 'privacy_notice'

export const ALLOWED_PIP_BLOCK_TYPES: ReadonlySet<PipBlockType> = new Set([
  'text',
  'clarifying_question',
  'single_choice',
  'monetary_comparison',
  'spend_save_slider',
  'budget_breakdown',
  'savings_progress',
  'calculation_result',
  'proposed_plan',
  'missing_info_warning',
  'privacy_notice',
])

export interface PipTextBlock {
  type: 'text'
  content: string
}

export interface PipClarifyingQuestionBlock {
  type: 'clarifying_question'
  question: string
  hint?: string
}

export interface PipSingleChoiceOption {
  label: string
  value: string
}

export interface PipSingleChoiceBlock {
  type: 'single_choice'
  prompt: string
  options: PipSingleChoiceOption[]
}

export interface PipMonetaryComparisonItem {
  label: string
  amount: number
  tone?: 'mint' | 'yellow' | 'peach' | 'lavender' | 'sky' | 'neutral'
  note?: string
}

export interface PipMonetaryComparisonBlock {
  type: 'monetary_comparison'
  title: string
  items: PipMonetaryComparisonItem[]
}

export interface PipSpendSaveSliderBlock {
  type: 'spend_save_slider'
  title: string
  availableAmount: number
  essentialsAmount: number
  initialSpendPercent: number
}

export interface PipBudgetBreakdownBlock {
  type: 'budget_breakdown'
  title: string
  totalBudget: number
  essentialsAmount: number
  wantsAmount: number
  savingsAmount: number
  essentialsPercent: number
  wantsPercent: number
  savingsPercent: number
}

export interface PipSavingsProgressBlock {
  type: 'savings_progress'
  title: string
  targetAmount: number
  savedAmount: number
  remainingAmount: number
  percentComplete: number
  requiredPerPeriod?: number
  periodUnit?: 'day' | 'week' | 'month'
  periodsCount?: number
}

export interface PipCalculationResultBlock {
  type: 'calculation_result'
  title: string
  verdict: 'positive' | 'caution' | 'warning' | 'neutral'
  summary: string
  metrics: { label: string; value: string }[]
}

export interface PipProposedPlanBlock {
  type: 'proposed_plan'
  planId: string
  kind: 'monthly_budget' | 'savings_goal' | 'spend_save_split'
  title: string
  summary: string
  monthlyBudget?: number
  savingsGoal?: number
  spendAmount?: number
  saveAmount?: number
  essentialsAmount?: number
  canApplyToCloud: boolean
}

export interface PipMissingInfoWarningBlock {
  type: 'missing_info_warning'
  title: string
  missingItems: string[]
}

export interface PipPrivacyNoticeBlock {
  type: 'privacy_notice'
  message: string
  canEnableContext: boolean
}

export type PipResponseBlock =
  | PipTextBlock
  | PipClarifyingQuestionBlock
  | PipSingleChoiceBlock
  | PipMonetaryComparisonBlock
  | PipSpendSaveSliderBlock
  | PipBudgetBreakdownBlock
  | PipSavingsProgressBlock
  | PipCalculationResultBlock
  | PipProposedPlanBlock
  | PipMissingInfoWarningBlock
  | PipPrivacyNoticeBlock

export interface PipResponseMetrics {
  latencyMs: number
  ttftMs?: number
  usedLiveLlm: boolean
  modelId?: string
  backend?: string
  toolsUsed?: string[]
  fallbackReason?: string
}

export interface PipStructuredResponse {
  expression: PipExpression
  blocks: PipResponseBlock[]
  providerLabel: string
  honestKind: PipProviderKind
  updatedMemory?: ConversationMemoryState
  metrics?: PipResponseMetrics
}

export interface PipMessage {
  id: string
  role: 'user' | 'pip'
  timestamp: number
  text?: string
  starterId?: PipStarterId
  response?: PipStructuredResponse
}

export interface PipSavedPlan {
  id: string
  kind: 'monthly_budget' | 'savings_goal' | 'spend_save_split'
  title: string
  summary: string
  monthlyBudget?: number
  savingsGoal?: number
  spendAmount?: number
  saveAmount?: number
  essentialsAmount?: number
  savedAt: number
  appliedToCloud: boolean
}

export interface PipPrivacyConsent {
  shareMonthlySummary: boolean
  shareBudgetSummary: boolean
  shareSelectedSavingsGoal: boolean
}

export const DEFAULT_PRIVACY_CONSENT: PipPrivacyConsent = {
  shareMonthlySummary: false,
  shareBudgetSummary: false,
  shareSelectedSavingsGoal: false,
}

export interface PipSharedContext {
  hasAnySharedData: boolean
  reportingMonthLabel: string
  monthlySummary?: {
    totalSpent: number
    expenseCount: number
    topCategory: string | null
    topCategoryAmount: number
    smallPurchasesCount: number
    smallPurchasesTotal: number
  }
  budgetSummary?: {
    hasSavedBudget: boolean
    monthlyBudget: number
    remainingBudget: number
    utilizationPercent: number
    isOverBudget: boolean
  }
  savingsGoalSummary?: {
    goalTitle: string
    targetAmount: number
    savedAmount: number
    remainingAmount: number
    targetDate: string | null
  }
}

export type PipProviderId = 'deterministic' | 'ollama_dev' | 'android_on_device'
export type PipProviderKind =
  | 'deterministic_guided'
  | 'local_dev_llm'
  | 'android_on_device_llm'

export interface PipProviderStatus {
  id: PipProviderId
  label: string
  honestKind: PipProviderKind
  available: boolean
  isLocalOnly: boolean
  description: string
  reasonUnavailable?: string
  modelName?: string
}

export interface PipRequest {
  userMessage: string
  starterId?: PipStarterId
  history: PipMessage[]
  memory?: ConversationMemoryState
  sharedContext: PipSharedContext
}
