import { isNativeAndroid } from '../../utils/mobile'
import {
  PipProviderStatus,
  PipRequest,
  PipStructuredResponse,
} from '../types'
import { PipAIProvider } from './providerInterface'

/**
 * Android On-Device Local LLM Adapter (LiteRT-LM / Gemma 3 contract).
 *
 * Architectural Honesty:
 * - Multi-GB model weights are NEVER bundled inside PocketWise.apk.
 * - Private financial conversations are NEVER silently routed to external cloud APIs.
 * - Until a native Capacitor LiteRT-LM plugin + user-downloaded quantized model pack
 *   (e.g. Gemma 3 1B INT4 ~550–700 MB) is installed on an eligible Android device
 *   (6 GB+ RAM recommended), this adapter cleanly reports `available: false` and the
 *   orchestrator falls back transparently to the Deterministic Guided Assistant.
 */
export const androidOnDeviceProvider: PipAIProvider = {
  id: 'android_on_device',
  label: 'Android On-Device LLM (LiteRT-LM)',
  honestKind: 'android_on_device_llm',

  async getStatus(): Promise<PipProviderStatus> {
    const isAndroid = isNativeAndroid()
    return {
      id: 'android_on_device',
      label: 'Android On-Device LLM (LiteRT-LM)',
      honestKind: 'android_on_device_llm',
      available: false,
      isLocalOnly: true,
      description:
        'Optional on-device quantized model runtime (Gemma 3 1B / LiteRT-LM). Keeps 100% of chat local without bundling weights into the APK.',
      reasonUnavailable: isAndroid
        ? 'No on-device model pack or native LiteRT-LM runtime is installed in this v1.1.0 build. Using Guided Financial Assistant locally.'
        : 'On-device Android LLM runtime is only applicable on eligible Android hardware with a downloaded local model pack.',
    }
  },

  async sendMessage(
    _request: PipRequest,
    _signal?: AbortSignal
  ): Promise<PipStructuredResponse> {
    throw new Error(
      'Android on-device LLM runtime is not installed in this build. Falling back to Guided Financial Assistant.'
    )
  },
}
