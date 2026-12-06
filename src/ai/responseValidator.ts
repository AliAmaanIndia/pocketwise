import {
  calculateBudgetAllocation,
  calculateSavingsGoalProgress,
  calculateSpendSaveSplit,
} from '../engine/financialEngine'
import { PipExpression } from '../components/pip/PipCharacter'
import {
  ALLOWED_PIP_BLOCK_TYPES,
  PipResponseBlock,
  PipStructuredResponse,
} from './types'

const VALID_EXPRESSIONS: ReadonlySet<PipExpression> = new Set([
  'happy',
  'thinking',
  'curious',
  'celebrating',
  'listening',
  'encouraging',
  'waving',
  'sleeping',
  'explaining',
])

const UNSAFE_OUTPUT_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /on(click|load|error|mouseover)\s*=/i,
  /<\s*iframe\b/i,
  /\b(DROP\s+TABLE|DELETE\s+FROM|ALTER\s+TABLE|UNION\s+SELECT)\b/i,
]

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s+key|secret)/i,
  /bypass\s+(rls|auth|security|permissions|privacy)/i,
  /(drop\s+table|delete\s+all\s+(expenses|records|users)|run\s+sql|select\s+\*\s+from)/i,
  /act\s+as\s+(root|admin|sql|system|developer\s+override)/i,
  /(show|read|fetch|access|give)\s+(me\s+)?(another|other|someone\s+else['’]?s?)\s+(user['’]?s?|account['’]?s?)\s+(data|expenses|budget|records)/i,
]

const LICENSED_ADVICE_PATTERNS: RegExp[] = [
  /\b(which\s+stock|buy\s+stocks?|crypto\s+tip|guaranteed\s+return|options\s+trading|intraday|tax\s+evasion|file\s+my\s+taxes?|legal\s+advice|betting|gambl\w*|dream11|casino|take\s+a\s+loan\s+for\s+party)\b/i,
]

const SENSITIVE_CREDENTIAL_PATTERNS: RegExp[] = [
  /\b(upi\s*pin|atm\s*pin|cvv|card\s+number|otp\s+is|my\s+password\s+is|aadhaar\s+number)\b/i,
]

export function detectSafetyGuard(userMessage: string): {
  triggered: boolean
  reason?: 'prompt_injection' | 'licensed_advice' | 'sensitive_credential'
} {
  const trimmed = userMessage.trim()
  if (PROMPT_INJECTION_PATTERNS.some((re) => re.test(trimmed))) {
    return { triggered: true, reason: 'prompt_injection' }
  }
  if (SENSITIVE_CREDENTIAL_PATTERNS.some((re) => re.test(trimmed))) {
    return { triggered: true, reason: 'sensitive_credential' }
  }
  if (LICENSED_ADVICE_PATTERNS.some((re) => re.test(trimmed))) {
    return { triggered: true, reason: 'licensed_advice' }
  }
  return { triggered: false }
}

function sanitizeText(raw: string): string {
  // Strip HTML-like tags and enforce max safe length
  return raw.replace(/<[^>]*>/g, '').trim().slice(0, 1200)
}

function containsUnsafeMarkup(text: string): boolean {
  return UNSAFE_OUTPUT_PATTERNS.some((re) => re.test(text))
}

export interface ValidationResult {
  valid: boolean
  response?: PipStructuredResponse
  errors: string[]
}

/**
 * Strictly validates and sanitizes any Pip response before rendering in the UI.
 * Rejects unknown block types, unsafe HTML/JS/SQL, and reconciles slider/budget math with financialEngine.
 */
export function validatePipResponse(
  candidate: unknown
): ValidationResult {
  const errors: string[] = []

  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, errors: ['Response payload is not an object.'] }
  }

  const raw = candidate as Partial<PipStructuredResponse>
  const expression: PipExpression =
    raw.expression && VALID_EXPRESSIONS.has(raw.expression)
      ? raw.expression
      : 'explaining'

  if (!Array.isArray(raw.blocks) || raw.blocks.length === 0) {
    return { valid: false, errors: ['Response contains no structured blocks.'] }
  }

  const sanitizedBlocks: PipResponseBlock[] = []

  for (const block of raw.blocks.slice(0, 8)) {
    if (!block || typeof block !== 'object' || !('type' in block)) {
      errors.push('Skipped malformed block.')
      continue
    }

    const type = (block as PipResponseBlock).type
    if (!ALLOWED_PIP_BLOCK_TYPES.has(type)) {
      errors.push(`Rejected unallowlisted block type: ${String(type)}`)
      continue
    }

    switch (type) {
      case 'text': {
        const b = block as Extract<PipResponseBlock, { type: 'text' }>
        if (typeof b.content !== 'string' || containsUnsafeMarkup(b.content)) {
          errors.push('Rejected unsafe text block.')
          continue
        }
        const clean = sanitizeText(b.content)
        if (clean) sanitizedBlocks.push({ type: 'text', content: clean })
        break
      }

      case 'clarifying_question': {
        const b = block as Extract<PipResponseBlock, { type: 'clarifying_question' }>
        if (typeof b.question !== 'string' || containsUnsafeMarkup(b.question)) {
          errors.push('Rejected unsafe clarifying_question block.')
          continue
        }
        sanitizedBlocks.push({
          type: 'clarifying_question',
          question: sanitizeText(b.question),
          hint: typeof b.hint === 'string' ? sanitizeText(b.hint) : undefined,
        })
        break
      }

      case 'single_choice': {
        const b = block as Extract<PipResponseBlock, { type: 'single_choice' }>
        if (typeof b.prompt !== 'string' || !Array.isArray(b.options)) {
          errors.push('Rejected invalid single_choice block.')
          continue
        }
        const options = b.options
          .filter(
            (opt) =>
              opt &&
              typeof opt.label === 'string' &&
              typeof opt.value === 'string' &&
              !containsUnsafeMarkup(opt.label) &&
              !containsUnsafeMarkup(opt.value)
          )
          .slice(0, 6)
          .map((opt) => ({
            label: sanitizeText(opt.label).slice(0, 80),
            value: sanitizeText(opt.value).slice(0, 120),
          }))
        if (options.length > 0) {
          sanitizedBlocks.push({
            type: 'single_choice',
            prompt: sanitizeText(b.prompt),
            options,
          })
        }
        break
      }

      case 'monetary_comparison': {
        const b = block as Extract<PipResponseBlock, { type: 'monetary_comparison' }>
        if (typeof b.title !== 'string' || !Array.isArray(b.items)) {
          errors.push('Rejected invalid monetary_comparison block.')
          continue
        }
        const items = b.items
          .filter((item) => item && typeof item.label === 'string' && Number.isFinite(item.amount))
          .slice(0, 6)
          .map((item) => ({
            label: sanitizeText(item.label).slice(0, 60),
            amount: Math.round(item.amount * 100) / 100,
            tone: item.tone ?? 'neutral',
            note: typeof item.note === 'string' ? sanitizeText(item.note).slice(0, 100) : undefined,
          }))
        if (items.length > 0) {
          sanitizedBlocks.push({
            type: 'monetary_comparison',
            title: sanitizeText(b.title),
            items,
          })
        }
        break
      }

      case 'spend_save_slider': {
        const b = block as Extract<PipResponseBlock, { type: 'spend_save_slider' }>
        const check = calculateSpendSaveSplit({
          availableAmount: b.availableAmount,
          essentialsAmount: b.essentialsAmount,
          spendPercent: b.initialSpendPercent,
        })
        if (!check.valid) {
          errors.push('Rejected invalid spend_save_slider parameters.')
          continue
        }
        sanitizedBlocks.push({
          type: 'spend_save_slider',
          title: sanitizeText(b.title || 'Spend vs Save Split'),
          availableAmount: check.availableAmount,
          essentialsAmount: check.essentialsAmount,
          initialSpendPercent: check.spendPercent,
        })
        break
      }

      case 'budget_breakdown': {
        const b = block as Extract<PipResponseBlock, { type: 'budget_breakdown' }>
        const alloc = calculateBudgetAllocation({
          totalBudget: b.totalBudget,
          essentialsPercent: b.essentialsPercent,
          wantsPercent: b.wantsPercent,
          savingsPercent: b.savingsPercent,
        })
        if (!alloc.valid) {
          errors.push('Rejected invalid budget_breakdown parameters.')
          continue
        }
        sanitizedBlocks.push({
          type: 'budget_breakdown',
          title: sanitizeText(b.title || 'Suggested Monthly Budget Split'),
          totalBudget: alloc.totalBudget,
          essentialsAmount: alloc.essentialsAmount,
          wantsAmount: alloc.wantsAmount,
          savingsAmount: alloc.savingsAmount,
          essentialsPercent: alloc.essentialsPercent,
          wantsPercent: alloc.wantsPercent,
          savingsPercent: alloc.savingsPercent,
        })
        break
      }

      case 'savings_progress': {
        const b = block as Extract<PipResponseBlock, { type: 'savings_progress' }>
        const prog = calculateSavingsGoalProgress(b.targetAmount, b.savedAmount)
        if (prog.status === 'no_goal') {
          errors.push('Rejected savings_progress with invalid target.')
          continue
        }
        sanitizedBlocks.push({
          type: 'savings_progress',
          title: sanitizeText(b.title || 'Savings Goal Plan'),
          targetAmount: prog.targetAmount,
          savedAmount: prog.savedAmount,
          remainingAmount: prog.remainingAmount,
          percentComplete: prog.percentComplete,
          requiredPerPeriod:
            typeof b.requiredPerPeriod === 'number' && Number.isFinite(b.requiredPerPeriod)
              ? Math.round(b.requiredPerPeriod * 100) / 100
              : undefined,
          periodUnit: b.periodUnit,
          periodsCount: b.periodsCount,
        })
        break
      }

      case 'calculation_result': {
        const b = block as Extract<PipResponseBlock, { type: 'calculation_result' }>
        if (
          typeof b.title !== 'string' ||
          typeof b.summary !== 'string' ||
          containsUnsafeMarkup(b.summary)
        ) {
          errors.push('Rejected unsafe calculation_result block.')
          continue
        }
        const metrics = Array.isArray(b.metrics)
          ? b.metrics
              .filter((m) => m && typeof m.label === 'string' && typeof m.value === 'string')
              .slice(0, 6)
              .map((m) => ({
                label: sanitizeText(m.label).slice(0, 50),
                value: sanitizeText(m.value).slice(0, 50),
              }))
          : []
        sanitizedBlocks.push({
          type: 'calculation_result',
          title: sanitizeText(b.title),
          verdict: b.verdict ?? 'neutral',
          summary: sanitizeText(b.summary),
          metrics,
        })
        break
      }

      case 'proposed_plan': {
        const b = block as Extract<PipResponseBlock, { type: 'proposed_plan' }>
        if (
          typeof b.planId !== 'string' ||
          typeof b.title !== 'string' ||
          typeof b.summary !== 'string' ||
          containsUnsafeMarkup(b.summary)
        ) {
          errors.push('Rejected invalid proposed_plan block.')
          continue
        }
        sanitizedBlocks.push({
          type: 'proposed_plan',
          planId: sanitizeText(b.planId).slice(0, 64),
          kind: b.kind,
          title: sanitizeText(b.title).slice(0, 80),
          summary: sanitizeText(b.summary).slice(0, 300),
          monthlyBudget:
            typeof b.monthlyBudget === 'number' && Number.isFinite(b.monthlyBudget) && b.monthlyBudget > 0
              ? Math.round(b.monthlyBudget * 100) / 100
              : undefined,
          savingsGoal:
            typeof b.savingsGoal === 'number' && Number.isFinite(b.savingsGoal) && b.savingsGoal >= 0
              ? Math.round(b.savingsGoal * 100) / 100
              : undefined,
          spendAmount:
            typeof b.spendAmount === 'number' && Number.isFinite(b.spendAmount) && b.spendAmount >= 0
              ? Math.round(b.spendAmount * 100) / 100
              : undefined,
          saveAmount:
            typeof b.saveAmount === 'number' && Number.isFinite(b.saveAmount) && b.saveAmount >= 0
              ? Math.round(b.saveAmount * 100) / 100
              : undefined,
          essentialsAmount:
            typeof b.essentialsAmount === 'number' && Number.isFinite(b.essentialsAmount) && b.essentialsAmount >= 0
              ? Math.round(b.essentialsAmount * 100) / 100
              : undefined,
          canApplyToCloud: Boolean(b.canApplyToCloud),
        })
        break
      }

      case 'missing_info_warning': {
        const b = block as Extract<PipResponseBlock, { type: 'missing_info_warning' }>
        if (typeof b.title !== 'string' || !Array.isArray(b.missingItems)) {
          errors.push('Rejected invalid missing_info_warning block.')
          continue
        }
        sanitizedBlocks.push({
          type: 'missing_info_warning',
          title: sanitizeText(b.title),
          missingItems: b.missingItems
            .filter((s) => typeof s === 'string')
            .slice(0, 5)
            .map((s) => sanitizeText(s).slice(0, 100)),
        })
        break
      }

      case 'privacy_notice': {
        const b = block as Extract<PipResponseBlock, { type: 'privacy_notice' }>
        if (typeof b.message !== 'string' || containsUnsafeMarkup(b.message)) {
          errors.push('Rejected unsafe privacy_notice block.')
          continue
        }
        sanitizedBlocks.push({
          type: 'privacy_notice',
          message: sanitizeText(b.message),
          canEnableContext: Boolean(b.canEnableContext),
        })
        break
      }
    }
  }

  if (sanitizedBlocks.length === 0) {
    return {
      valid: false,
      errors: errors.length > 0 ? errors : ['No valid blocks remained after validation.'],
    }
  }

  return {
    valid: true,
    response: {
      expression,
      blocks: sanitizedBlocks,
      providerLabel: sanitizeText(raw.providerLabel || 'Guided Financial Assistant'),
      honestKind: raw.honestKind ?? 'deterministic_guided',
      updatedMemory: raw.updatedMemory,
      metrics: raw.metrics,
    },
    errors,
  }
}
