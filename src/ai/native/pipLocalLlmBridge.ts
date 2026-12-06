import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core'

export interface DeviceCapabilities {
  totalRamMb: number
  availableRamMb: number
  lowMemory: boolean
  availableStorageMb: number
  supportedAbis: string[]
  is64BitArm: boolean
  sdkInt: number
  supported: boolean
  recommendedTier: 'compact' | 'balanced' | 'full' | 'unsupported'
}

export interface NativeModelStatus {
  modelId: string
  installed: boolean
  offlineReady: boolean
  fileSizeBytes: number
  partialBytes: number
  downloading: boolean
  loaded: boolean
  activeModelId: string
  backend: string
}

export interface DownloadProgressEvent {
  modelId: string
  downloadedBytes: number
  totalBytes: number
  percent: number
  status: 'downloading' | 'verifying' | 'completed' | 'cancelled' | 'error'
  error?: string
}

export interface LlmTokenEvent {
  requestId: string
  token: string
  fullText: string
}

export interface LlmCompleteEvent {
  requestId: string
  fullText: string
  latencyMs: number
  ttftMs: number
  chunkCount: number
}

export interface LlmErrorEvent {
  requestId: string
  code: string
  message: string
}

export interface PipLocalLlmPluginInterface {
  getDeviceCapabilities(): Promise<DeviceCapabilities>
  getModelStatus(options: {
    modelId: string
    fileName: string
  }): Promise<NativeModelStatus>
  downloadModel(options: {
    modelId: string
    url: string
    fileName: string
    expectedSha256: string
    expectedSizeBytes: number
  }): Promise<{ started: boolean; modelId: string }>
  cancelDownload(options: {
    modelId: string
    fileName: string
    deletePartial?: boolean
  }): Promise<{ cancelled: boolean }>
  deleteModel(options: {
    modelId: string
    fileName: string
  }): Promise<{ deleted: boolean }>
  initializeModel(options: {
    modelId: string
    fileName: string
    backend: 'cpu' | 'gpu'
    systemPrompt: string
    maxNumTokens?: number
  }): Promise<{
    initialized: boolean
    modelId: string
    backend: string
    loadTimeMs: number
  }>
  resetConversation(options: {
    systemPrompt?: string
  }): Promise<{ reset: boolean }>
  generateResponse(options: {
    requestId: string
    prompt: string
    timeoutMs?: number
  }): Promise<{ accepted: boolean; requestId: string }>
  cancelGeneration(options: {
    requestId?: string
  }): Promise<{ cancelled: boolean }>
  unloadModel(): Promise<{ unloaded: boolean }>
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>
  addListener(
    eventName: 'llmToken',
    listenerFunc: (event: LlmTokenEvent) => void
  ): Promise<PluginListenerHandle>
  addListener(
    eventName: 'llmComplete',
    listenerFunc: (event: LlmCompleteEvent) => void
  ): Promise<PluginListenerHandle>
  addListener(
    eventName: 'llmError',
    listenerFunc: (event: LlmErrorEvent) => void
  ): Promise<PluginListenerHandle>
  addListener(
    eventName: 'modelUnloaded',
    listenerFunc: (event: { reason: string }) => void
  ): Promise<PluginListenerHandle>
}

const NativePipLocalLlm =
  registerPlugin<PipLocalLlmPluginInterface>('PipLocalLlm')

export function isAndroidLocalLlmPluginAvailable(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'android' &&
    Capacitor.isPluginAvailable('PipLocalLlm')
  )
}

export const pipLocalLlmBridge = NativePipLocalLlm
