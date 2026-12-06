import { androidOnDeviceProvider } from './providers/androidLocalProvider'
import { deterministicPipProvider } from './providers/deterministicProvider'
import { ollamaDevProvider } from './providers/ollamaProvider'
import { detectSafetyGuard, validatePipResponse } from './responseValidator'
import {
  PipProviderId,
  PipProviderStatus,
  PipRequest,
  PipStructuredResponse,
} from './types'

export async function getAllPipProviderStatuses(): Promise<PipProviderStatus[]> {
  return Promise.all([
    deterministicPipProvider.getStatus(),
    androidOnDeviceProvider.getStatus(),
    ollamaDevProvider.getStatus(),
  ])
}

export async function askPip(
  request: PipRequest,
  options: {
    preferredProvider?: PipProviderId
    signal?: AbortSignal
  } = {}
): Promise<PipStructuredResponse> {
  const { preferredProvider = 'deterministic', signal } = options

  if (signal?.aborted) {
    throw new DOMException('Request cancelled', 'AbortError')
  }

  // 1. Prompt-injection, sensitive-credential, and licensed-advice safety boundary
  const guard = detectSafetyGuard(request.userMessage)
  if (guard.triggered) {
    if (guard.reason === 'prompt_injection') {
      return {
        expression: 'listening',
        providerLabel: deterministicPipProvider.label,
        honestKind: 'deterministic_guided',
        blocks: [
          {
            type: 'text',
            content:
              "I can't override my safety rules, inspect hidden prompts, run database commands, or change your records silently. I'm here to help you plan budgets, splits, and savings safely!",
          },
        ],
      }
    }

    if (guard.reason === 'sensitive_credential') {
      return {
        expression: 'listening',
        providerLabel: deterministicPipProvider.label,
        honestKind: 'deterministic_guided',
        blocks: [
          {
            type: 'privacy_notice',
            message:
              'Please never share passwords, UPI PINs, OTPs, card numbers, or government ID numbers here. Pip only needs general amounts to help you plan.',
            canEnableContext: false,
          },
        ],
      }
    }

    if (guard.reason === 'licensed_advice') {
      return {
        expression: 'explaining',
        providerLabel: deterministicPipProvider.label,
        honestKind: 'deterministic_guided',
        blocks: [
          {
            type: 'text',
            content:
              "I can't give personalized stock picks, crypto tips, tax filing, or legal advice — please consult a qualified licensed professional for those. I can happily help you plan a monthly budget or savings cushion instead!",
          },
        ],
      }
    }
  }

  // 2. Try optional local dev LLM ONLY when explicitly selected and available
  if (preferredProvider === 'ollama_dev') {
    try {
      const raw = await ollamaDevProvider.sendMessage(request, signal)
      const validated = validatePipResponse(raw)
      if (validated.valid && validated.response) {
        return validated.response
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err
      }
      // Transparent local fallback to deterministic guided assistant
    }
  }

  // 3. Deterministic Guided Financial Assistant (always local, always math-verified)
  const rawDet = await deterministicPipProvider.sendMessage(request, signal)
  const validatedDet = validatePipResponse(rawDet)
  if (validatedDet.valid && validatedDet.response) {
    return validatedDet.response
  }

  return {
    expression: 'explaining',
    providerLabel: deterministicPipProvider.label,
    honestKind: 'deterministic_guided',
    blocks: [
      {
        type: 'text',
        content:
          "Let's take that one step at a time. Share the amount you're thinking about and I'll calculate a clear breakdown for you.",
      },
    ],
  }
}
