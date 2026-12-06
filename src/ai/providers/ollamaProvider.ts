import { isNativePlatform } from '../../utils/mobile'
import { PIP_SYSTEM_PROMPT } from '../pipSystemPrompt'
import {
  PipProviderStatus,
  PipRequest,
  PipStructuredResponse,
} from '../types'
import { PipAIProvider } from './providerInterface'

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434'
const PREFERRED_SMALL_MODELS = [
  'gemma3:1b',
  'gemma3:4b',
  'qwen2.5:1.5b',
  'qwen2.5:3b',
  'llama3.2:1b',
  'llama3.2:3b',
  'phi3:mini',
]

/**
 * Local developer-laptop Ollama adapter.
 * Strictly disabled in production builds and Android APK packages.
 */
export const ollamaDevProvider: PipAIProvider = {
  id: 'ollama_dev',
  label: 'Local Dev LLM (Ollama)',
  honestKind: 'local_dev_llm',

  async getStatus(): Promise<PipProviderStatus> {
    if (!import.meta.env.DEV || isNativePlatform()) {
      return {
        id: 'ollama_dev',
        label: 'Local Dev LLM (Ollama)',
        honestKind: 'local_dev_llm',
        available: false,
        isLocalOnly: true,
        description: 'Developer workstation local LLM mode (disabled in production & Android builds).',
        reasonUnavailable: 'Disabled in production and mobile builds for privacy and portability.',
      }
    }

    try {
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 1200)
      const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
        signal: controller.signal,
      })
      window.clearTimeout(timeout)

      if (!res.ok) {
        return {
          id: 'ollama_dev',
          label: 'Local Dev LLM (Ollama)',
          honestKind: 'local_dev_llm',
          available: false,
          isLocalOnly: true,
          description: 'Connects to localhost Ollama during local web development.',
          reasonUnavailable: `Ollama returned HTTP ${res.status}.`,
        }
      }

      const data = (await res.json()) as { models?: { name: string }[] }
      const installed = (data.models ?? []).map((m) => m.name)
      const selected =
        PREFERRED_SMALL_MODELS.find((m) => installed.includes(m)) ?? installed[0]

      if (!selected) {
        return {
          id: 'ollama_dev',
          label: 'Local Dev LLM (Ollama)',
          honestKind: 'local_dev_llm',
          available: false,
          isLocalOnly: true,
          description: 'Connects to localhost Ollama during local web development.',
          reasonUnavailable: 'Ollama is running but no local model is pulled yet.',
        }
      }

      return {
        id: 'ollama_dev',
        label: `Local Dev LLM (${selected})`,
        honestKind: 'local_dev_llm',
        available: true,
        isLocalOnly: true,
        modelName: selected,
        description: `Connected to localhost Ollama model ${selected}. Financial math is still verified by the deterministic engine.`,
      }
    } catch {
      return {
        id: 'ollama_dev',
        label: 'Local Dev LLM (Ollama)',
        honestKind: 'local_dev_llm',
        available: false,
        isLocalOnly: true,
        description: 'Connects to localhost Ollama during local web development.',
        reasonUnavailable: 'Local Ollama server is not running on 127.0.0.1:11434.',
      }
    }
  },

  async sendMessage(
    request: PipRequest,
    signal?: AbortSignal
  ): Promise<PipStructuredResponse> {
    const status = await this.getStatus()
    if (!status.available || !status.modelName) {
      throw new Error(status.reasonUnavailable ?? 'Local Ollama provider unavailable.')
    }

    const promptContext = JSON.stringify(request.sharedContext)
    const userPrompt = [
      'Return valid JSON matching: {"expression":"explaining","blocks":[{"type":"text","content":"..."}]}',
      `Opted-in anonymized context: ${promptContext}`,
      `User message: ${request.userMessage}`,
    ].join('\n')

    const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model: status.modelName,
        system: PIP_SYSTEM_PROMPT,
        prompt: userPrompt,
        format: 'json',
        stream: false,
        options: { temperature: 0.2 },
      }),
    })

    if (!res.ok) {
      throw new Error(`Ollama generation failed (HTTP ${res.status}).`)
    }

    const data = (await res.json()) as { response?: string }
    const parsed = JSON.parse(data.response ?? '{}') as Partial<PipStructuredResponse>

    return {
      expression: parsed.expression ?? 'explaining',
      blocks: Array.isArray(parsed.blocks)
        ? parsed.blocks
        : [{ type: 'text', content: String(data.response ?? '').slice(0, 600) }],
      providerLabel: status.label,
      honestKind: 'local_dev_llm',
    }
  },
}
