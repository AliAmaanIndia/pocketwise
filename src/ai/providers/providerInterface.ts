import {
  PipProviderId,
  PipProviderKind,
  PipProviderStatus,
  PipRequest,
  PipStructuredResponse,
} from '../types'

export interface PipAIProvider {
  readonly id: PipProviderId
  readonly label: string
  readonly honestKind: PipProviderKind
  getStatus(): Promise<PipProviderStatus>
  sendMessage(
    request: PipRequest,
    signal?: AbortSignal
  ): Promise<PipStructuredResponse>
}
