import { PluginListenerHandle } from '@capacitor/core'
import { isNativeAndroid } from '../../utils/mobile'
import { buildCompactMemorySummary } from '../conversationMemory'
import { getModelSpecById, LOCAL_MODEL_CATALOG, LocalModelSpec } from '../modelCatalog'
import {
  DeviceCapabilities,
  isAndroidLocalLlmPluginAvailable,
  NativeModelStatus,
  pipLocalLlmBridge,
} from '../native/pipLocalLlmBridge'
import { PIP_SYSTEM_PROMPT } from '../pipSystemPrompt'
import {
  PipProviderStatus,
  PipRequest,
  PipStructuredResponse,
} from '../types'
import { PipAIProvider } from './providerInterface'

export interface AndroidRuntimeSnapshot {
  pluginAvailable: boolean
  capabilities: DeviceCapabilities | null
  modelStatuses: Record<string, NativeModelStatus>
  activeLoadedModelId: string | null
  activeBackend: string | null
}

let cachedLoadedModelId: string | null = null
let cachedBackend: string = 'CPU'

export async function inspectAndroidLlmRuntime(): Promise<AndroidRuntimeSnapshot> {
  if (!isAndroidLocalLlmPluginAvailable()) {
    return {
      pluginAvailable: false,
      capabilities: null,
      modelStatuses: {},
      activeLoadedModelId: null,
      activeBackend: null,
    }
  }

  try {
    const capabilities = await pipLocalLlmBridge.getDeviceCapabilities()
    const statuses: Record<string, NativeModelStatus> = {}
    let loadedId: string | null = null
    let backend: string | null = null

    for (const spec of LOCAL_MODEL_CATALOG) {
      const status = await pipLocalLlmBridge.getModelStatus({
        modelId: spec.id,
        fileName: spec.fileName,
      })
      statuses[spec.id] = status
      if (status.loaded) {
        loadedId = status.modelId
        backend = status.backend || 'CPU'
      }
    }

    cachedLoadedModelId = loadedId
    if (backend) cachedBackend = backend

    return {
      pluginAvailable: true,
      capabilities,
      modelStatuses: statuses,
      activeLoadedModelId: loadedId,
      activeBackend: backend,
    }
  } catch {
    return {
      pluginAvailable: true,
      capabilities: null,
      modelStatuses: {},
      activeLoadedModelId: null,
      activeBackend: null,
    }
  }
}

export async function initializeAndroidModel(
  modelSpec: LocalModelSpec
): Promise<{ backend: string; loadTimeMs: number }> {
  if (!isAndroidLocalLlmPluginAvailable()) {
    throw new Error('Native Android LiteRT-LM runtime is only available in the Android APK.')
  }
  const res = await pipLocalLlmBridge.initializeModel({
    modelId: modelSpec.id,
    fileName: modelSpec.fileName,
    backend: modelSpec.preferredBackend,
    systemPrompt: PIP_SYSTEM_PROMPT,
    maxNumTokens: modelSpec.contextWindowTokens,
  })
  cachedLoadedModelId = res.modelId
  cachedBackend = res.backend || 'CPU'
  return { backend: cachedBackend, loadTimeMs: res.loadTimeMs }
}

export async function unloadAndroidModel(): Promise<void> {
  cachedLoadedModelId = null
  if (!isAndroidLocalLlmPluginAvailable()) return
  await pipLocalLlmBridge.unloadModel()
}

export async function resetAndroidConversation(): Promise<void> {
  if (!isAndroidLocalLlmPluginAvailable() || !cachedLoadedModelId) return
  try {
    await pipLocalLlmBridge.resetConversation({
      systemPrompt: PIP_SYSTEM_PROMPT,
    })
  } catch {
    // Non-fatal if engine was unloaded under memory pressure
  }
}

export async function streamFromAndroidLocalLlm(options: {
  request: PipRequest
  groundedFactsSummary: string
  signal?: AbortSignal
  onToken?: (partialText: string) => void
  timeoutMs?: number
}): Promise<{
  text: string
  latencyMs: number
  ttftMs: number
  modelId: string
  backend: string
}> {
  const { request, groundedFactsSummary, signal, onToken, timeoutMs = 45_000 } = options

  if (!isAndroidLocalLlmPluginAvailable()) {
    throw new Error('ANDROID_RUNTIME_UNAVAILABLE')
  }

  // Ensure an installed model is loaded
  let activeModelId = cachedLoadedModelId
  if (!activeModelId) {
    const snap = await inspectAndroidLlmRuntime()
    if (snap.activeLoadedModelId) {
      activeModelId = snap.activeLoadedModelId
    } else {
      const firstInstalled = LOCAL_MODEL_CATALOG.find(
        (m) => snap.modelStatuses[m.id]?.installed
      )
      if (!firstInstalled) {
        throw new Error('MODEL_NOT_INSTALLED')
      }
      await initializeAndroidModel(firstInstalled)
      activeModelId = firstInstalled.id
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Request cancelled', 'AbortError')
  }

  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const memoryLine = request.memory
    ? buildCompactMemorySummary(request.memory)
    : 'none'

  const prompt = [
    '[VERIFIED CONTEXT — DO NOT INVENT NUMBERS]',
    `Remembered conversation facts: ${memoryLine}`,
    `Opted-in account summary: ${
      request.sharedContext.hasAnySharedData
        ? JSON.stringify(request.sharedContext)
        : 'None shared (respect privacy)'
    }`,
    `Verified engine facts for this turn: ${groundedFactsSummary}`,
    '',
    'Respond warmly and concisely in plain text (no raw HTML, no markdown tables). Match the user language (English/Hindi/Hinglish). Do not contradict the verified engine figures.',
    `User: ${request.userMessage}`,
  ].join('\n')

  return new Promise((resolve, reject) => {
    const handles: PluginListenerHandle[] = []
    let settled = false

    const cleanup = () => {
      for (const h of handles) {
        void h.remove()
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort)
      }
    }

    const onAbort = () => {
      if (settled) return
      settled = true
      void pipLocalLlmBridge.cancelGeneration({ requestId })
      cleanup()
      reject(new DOMException('Generation cancelled', 'AbortError'))
    }

    if (signal) {
      signal.addEventListener('abort', onAbort)
    }

    void (async () => {
      try {
        handles.push(
          await pipLocalLlmBridge.addListener('llmToken', (evt) => {
            if (evt.requestId !== requestId || settled) return
            onToken?.(evt.fullText)
          })
        )
        handles.push(
          await pipLocalLlmBridge.addListener('llmComplete', (evt) => {
            if (evt.requestId !== requestId || settled) return
            settled = true
            cleanup()
            resolve({
              text: evt.fullText.trim(),
              latencyMs: evt.latencyMs,
              ttftMs: evt.ttftMs,
              modelId: activeModelId!,
              backend: cachedBackend,
            })
          })
        )
        handles.push(
          await pipLocalLlmBridge.addListener('llmError', (evt) => {
            if (evt.requestId !== requestId || settled) return
            settled = true
            cleanup()
            if (evt.code === 'CANCELLED') {
              reject(new DOMException(evt.message, 'AbortError'))
            } else {
              reject(new Error(`${evt.code}: ${evt.message}`))
            }
          })
        )

        await pipLocalLlmBridge.generateResponse({
          requestId,
          prompt,
          timeoutMs,
        })
      } catch (err) {
        if (!settled) {
          settled = true
          cleanup()
          reject(err instanceof Error ? err : new Error(String(err)))
        }
      }
    })()
  })
}

export const androidOnDeviceProvider: PipAIProvider = {
  id: 'android_on_device',
  label: 'On-Device AI (LiteRT-LM)',
  honestKind: 'android_on_device_llm',

  async getStatus(): Promise<PipProviderStatus> {
    if (!isNativeAndroid() || !isAndroidLocalLlmPluginAvailable()) {
      return {
        id: 'android_on_device',
        label: 'On-Device AI (LiteRT-LM)',
        honestKind: 'android_on_device_llm',
        available: false,
        isLocalOnly: true,
        description:
          'Google LiteRT-LM on-device Android runtime for Gemma 4 & Qwen models. Runs 100% locally offline after voluntary download.',
        reasonUnavailable:
          'Running in web browser. Install PocketWise Play Android APK on a 64-bit Android device (4 GB+ RAM) to use on-device LiteRT-LM models.',
      }
    }

    const snap = await inspectAndroidLlmRuntime()
    if (!snap.capabilities?.supported) {
      return {
        id: 'android_on_device',
        label: 'On-Device AI (LiteRT-LM)',
        honestKind: 'android_on_device_llm',
        available: false,
        isLocalOnly: true,
        description: 'Google LiteRT-LM on-device Android runtime.',
        reasonUnavailable: snap.capabilities
          ? `Device does not meet minimum requirements (64-bit arm64-v8a, Android 8+, ≥3.5 GB RAM; detected ${snap.capabilities.totalRamMb} MB RAM).`
          : 'Could not verify Android device capabilities.',
      }
    }

    const installedSpec = LOCAL_MODEL_CATALOG.find(
      (m) => snap.modelStatuses[m.id]?.installed
    )

    if (!installedSpec) {
      return {
        id: 'android_on_device',
        label: 'On-Device AI (LiteRT-LM)',
        honestKind: 'android_on_device_llm',
        available: false,
        isLocalOnly: true,
        description:
          'Native LiteRT-LM runtime is ready on this Android device. Download a model voluntarily in AI Model Manager to enable on-device generative AI.',
        reasonUnavailable:
          'No local model downloaded yet. Open AI Model Manager to download an ungated model (starting at 487 MB).',
      }
    }

    const activeSpec =
      (snap.activeLoadedModelId
        ? getModelSpecById(snap.activeLoadedModelId)
        : undefined) ?? installedSpec

    return {
      id: 'android_on_device',
      label: `On-Device AI (${activeSpec.name})`,
      honestKind: 'android_on_device_llm',
      available: true,
      isLocalOnly: true,
      modelName: activeSpec.name,
      description: `Installed locally in private Android storage (${activeSpec.sizeLabel}). Ready for offline on-device inference via LiteRT-LM (${snap.activeBackend ?? activeSpec.preferredBackend.toUpperCase()}).`,
    }
  },

  async sendMessage(
    request: PipRequest,
    signal?: AbortSignal
  ): Promise<PipStructuredResponse> {
    const out = await streamFromAndroidLocalLlm({
      request,
      groundedFactsSummary: 'No precomputed tool payload supplied.',
      signal,
    })
    const spec = getModelSpecById(out.modelId)
    return {
      expression: 'explaining',
      providerLabel: `On-Device AI (${spec?.name ?? out.modelId})`,
      honestKind: 'android_on_device_llm',
      blocks: [{ type: 'text', content: out.text }],
      metrics: {
        latencyMs: out.latencyMs,
        ttftMs: out.ttftMs,
        usedLiveLlm: true,
        modelId: out.modelId,
        backend: out.backend,
      },
    }
  },
}
