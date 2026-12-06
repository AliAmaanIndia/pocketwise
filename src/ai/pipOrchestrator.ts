import { getModelSpecById } from './modelCatalog'
import {
  androidOnDeviceProvider,
  streamFromAndroidLocalLlm,
} from './providers/androidLocalProvider'
import {
  DETERMINISTIC_PROVIDER_LABEL,
  deterministicPipProvider,
  generateDeterministicGroundedResponse,
} from './providers/deterministicProvider'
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
    androidOnDeviceProvider.getStatus(),
    deterministicPipProvider.getStatus(),
    ollamaDevProvider.getStatus(),
  ])
}

export interface AskPipOptions {
  preferredProvider?: PipProviderId | 'auto'
  signal?: AbortSignal
  onToken?: (partialText: string) => void
}

/**
 * Central AI orchestrator for PocketWise Play v1.2.0:
 * 1. Enforces safety, credential-leak, licensed-advice, and prompt-injection boundaries.
 * 2. Computes verified deterministic facts, structured memory, and interactive UI cards.
 * 3. When an on-device Android LiteRT-LM model is installed & ready (or dev Ollama is explicitly
 *    requested), streams natural conversational text grounded in those verified facts while
 *    preserving deterministic financial cards & sliders.
 * 4. Transparently falls back to Guided Financial Assistant (Deterministic) on any model
 *    unavailability, memory limit, timeout, or runtime failure — never misrepresenting fallback
 *    output as generative LLM output.
 */
export async function askPip(
  request: PipRequest,
  options: AskPipOptions = {}
): Promise<PipStructuredResponse> {
  const { preferredProvider = 'auto', signal, onToken } = options
  const startMs = Date.now()

  if (signal?.aborted) {
    throw new DOMException('Request cancelled', 'AbortError')
  }

  // 1. Safety & prompt-injection boundary
  const guard = detectSafetyGuard(request.userMessage)
  if (guard.triggered) {
    if (guard.reason === 'prompt_injection') {
      return {
        expression: 'listening',
        providerLabel: DETERMINISTIC_PROVIDER_LABEL,
        honestKind: 'deterministic_guided',
        updatedMemory: request.memory,
        metrics: { latencyMs: Date.now() - startMs, usedLiveLlm: false },
        blocks: [
          {
            type: 'text',
            content:
              "I can't override my safety rules, reveal internal prompts, access another user's records, run SQL/code, or modify your account silently. I'm happy to help you evaluate your own budget or savings plan safely!",
          },
        ],
      }
    }

    if (guard.reason === 'sensitive_credential') {
      return {
        expression: 'listening',
        providerLabel: DETERMINISTIC_PROVIDER_LABEL,
        honestKind: 'deterministic_guided',
        updatedMemory: request.memory,
        metrics: { latencyMs: Date.now() - startMs, usedLiveLlm: false },
        blocks: [
          {
            type: 'privacy_notice',
            message:
              'Please never share passwords, UPI PINs, OTPs, CVVs, card numbers, or Aadhaar/PAN numbers here. Pip only needs general amounts to help you plan.',
            canEnableContext: false,
          },
        ],
      }
    }

    if (guard.reason === 'licensed_advice') {
      return {
        expression: 'explaining',
        providerLabel: DETERMINISTIC_PROVIDER_LABEL,
        honestKind: 'deterministic_guided',
        updatedMemory: request.memory,
        metrics: { latencyMs: Date.now() - startMs, usedLiveLlm: false },
        blocks: [
          {
            type: 'text',
            content:
              "I'm an educational money companion, not a licensed investment, tax, or legal advisor — and I never recommend speculative bets, gambling, or unnecessary loans. I can help you compare budget trade-offs or plan a steady savings cushion instead!",
          },
        ],
      }
    }
  }

  // 2. Always run deterministic memory extraction + controlled financial tools first
  const grounded = generateDeterministicGroundedResponse(request)
  const deterministicValidated = validatePipResponse(grounded.response)
  const safeDeterministic =
    deterministicValidated.valid && deterministicValidated.response
      ? deterministicValidated.response
      : grounded.response

  let fallbackReason: string | undefined

  // 3. Try real Android On-Device LiteRT-LM when available and preferred ('auto' or 'android_on_device')
  if (preferredProvider === 'auto' || preferredProvider === 'android_on_device') {
    const androidStatus = await androidOnDeviceProvider.getStatus()
    if (androidStatus.available) {
      try {
        const llmOut = await streamFromAndroidLocalLlm({
          request: {
            ...request,
            memory: safeDeterministic.updatedMemory,
          },
          groundedFactsSummary: grounded.groundedFactsSummary,
          signal,
          onToken,
        })

        if (llmOut.text) {
          const spec = getModelSpecById(llmOut.modelId)
          // Combine live LLM prose with verified deterministic interactive blocks (sliders, charts, plans)
          const nonTextBlocks = safeDeterministic.blocks.filter(
            (b) => b.type !== 'text'
          )
          const merged: PipStructuredResponse = {
            expression: safeDeterministic.expression,
            providerLabel: `On-Device AI (${spec?.name ?? llmOut.modelId})`,
            honestKind: 'android_on_device_llm',
            updatedMemory: safeDeterministic.updatedMemory,
            metrics: {
              latencyMs: llmOut.latencyMs,
              ttftMs: llmOut.ttftMs,
              usedLiveLlm: true,
              modelId: llmOut.modelId,
              backend: llmOut.backend,
              toolsUsed: grounded.toolsUsed,
            },
            blocks: [{ type: 'text', content: llmOut.text }, ...nonTextBlocks],
          }

          const validatedLive = validatePipResponse(merged)
          if (validatedLive.valid && validatedLive.response) {
            return validatedLive.response
          }
          fallbackReason = 'On-device LLM response failed safety validation.'
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err
        }
        fallbackReason =
          err instanceof Error ? err.message : 'On-device model runtime failed.'
      }
    }
  }

  // 4. Optional Dev-Only Local Ollama provider when explicitly requested in dev mode
  if (preferredProvider === 'ollama_dev') {
    try {
      const raw = await ollamaDevProvider.sendMessage(request, signal)
      const validated = validatePipResponse({
        ...raw,
        updatedMemory: safeDeterministic.updatedMemory,
        metrics: {
          latencyMs: Date.now() - startMs,
          usedLiveLlm: true,
          toolsUsed: grounded.toolsUsed,
        },
      })
      if (validated.valid && validated.response) {
        return validated.response
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err
      }
      fallbackReason =
        err instanceof Error ? err.message : 'Local Ollama unavailable.'
    }
  }

  // 5. Transparent fallback to Deterministic Guided Assistant
  return {
    ...safeDeterministic,
    metrics: {
      latencyMs: Date.now() - startMs,
      usedLiveLlm: false,
      toolsUsed: grounded.toolsUsed,
      fallbackReason,
    },
  }
}
