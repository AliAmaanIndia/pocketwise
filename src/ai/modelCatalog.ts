export type ModelTier = 'compact' | 'balanced' | 'full'

export interface LocalModelSpec {
  id: string
  name: string
  family: 'Gemma 4' | 'Qwen 3.5' | 'Qwen 2.5'
  tier: ModelTier
  fileName: string
  downloadUrl: string
  sizeBytes: number
  sizeLabel: string
  requiredStorageMb: number
  minRamMb: number
  sha256: string
  license: string
  ungated: boolean
  preferredBackend: 'cpu' | 'gpu'
  contextWindowTokens: number
  languages: string
  summary: string
  recommendedBadge?: string
}

/**
 * Curated, ungated Apache-2.0 LiteRT-LM (.litertlm) models from Hugging Face `litert-community`.
 * Exact byte sizes and SHA-256 digests verified directly from Hugging Face LFS metadata.
 * Multi-GB weights are NEVER bundled inside PocketWise.apk; users download voluntarily into
 * private Android storage.
 */
export const LOCAL_MODEL_CATALOG: readonly LocalModelSpec[] = [
  {
    id: 'qwen3.5-0.8b-litertlm',
    name: 'Qwen 3.5 0.8B (Compact)',
    family: 'Qwen 3.5',
    tier: 'compact',
    fileName: 'Qwen3.5-0.8B_mixed48_h1024.litertlm',
    downloadUrl:
      'https://huggingface.co/litert-community/Qwen3.5-0.8B/resolve/main/Qwen3.5-0.8B_mixed48_h1024.litertlm',
    sizeBytes: 486_539_264,
    sizeLabel: '487 MB',
    requiredStorageMb: 1000,
    minRamMb: 3500,
    sha256: '61c65dbcaa86461184df1b60a82941c5d3e65fb535411d1b2192ccf222e98b35',
    license: 'Apache 2.0',
    ungated: true,
    preferredBackend: 'cpu',
    contextWindowTokens: 2048,
    languages: 'English, basic Hinglish',
    summary:
      'Smallest ungated LiteRT-LM model (~487 MB). Designed for 4 GB+ RAM student phones with fastest download and lowest memory footprint.',
    recommendedBadge: 'Smallest Download',
  },
  {
    id: 'qwen2.5-1.5b-litertlm',
    name: 'Qwen 2.5 1.5B Instruct (Balanced)',
    family: 'Qwen 2.5',
    tier: 'balanced',
    fileName: 'Qwen2.5-1.5B-Instruct_multi-prefill-seq_q8_ekv4096.litertlm',
    downloadUrl:
      'https://huggingface.co/litert-community/Qwen2.5-1.5B-Instruct/resolve/main/Qwen2.5-1.5B-Instruct_multi-prefill-seq_q8_ekv4096.litertlm',
    sizeBytes: 1_597_922_856,
    sizeLabel: '1.60 GB',
    requiredStorageMb: 2200,
    minRamMb: 5500,
    sha256: 'c4a9b7289365ab80fe599b844b77ad253eb3c53fb0e5d963d699146a6f01255e',
    license: 'Apache 2.0',
    ungated: true,
    preferredBackend: 'gpu',
    contextWindowTokens: 4096,
    languages: 'English, Hinglish, Hindi',
    summary:
      'Strong structured instruction following and 4K context for 6 GB+ RAM mid-range Android devices.',
    recommendedBadge: 'Balanced 6 GB+',
  },
  {
    id: 'gemma-4-e2b-it-litertlm',
    name: 'Gemma 4 E2B IT (Flagship Edge)',
    family: 'Gemma 4',
    tier: 'full',
    fileName: 'gemma-4-E2B-it.litertlm',
    downloadUrl:
      'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm',
    sizeBytes: 2_588_147_712,
    sizeLabel: '2.59 GB',
    requiredStorageMb: 3200,
    minRamMb: 7500,
    sha256: '181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c',
    license: 'Apache 2.0',
    ungated: true,
    preferredBackend: 'gpu',
    contextWindowTokens: 4096,
    languages: 'English, Hindi, Hinglish (best multilingual)',
    summary:
      'Google’s Apache-2.0 Gemma 4 edge model for 8 GB+ RAM phones. Highest conversational warmth, Hindi/Hinglish fluency, and financial reasoning.',
    recommendedBadge: 'Best Quality 8 GB+',
  },
] as const

export function getModelSpecById(modelId: string): LocalModelSpec | undefined {
  return LOCAL_MODEL_CATALOG.find((m) => m.id === modelId)
}

export function pickRecommendedModelForRam(totalRamMb: number): LocalModelSpec {
  if (totalRamMb >= 7500) return LOCAL_MODEL_CATALOG[2] // Gemma 4 E2B IT
  if (totalRamMb >= 5500) return LOCAL_MODEL_CATALOG[1] // Qwen 2.5 1.5B
  return LOCAL_MODEL_CATALOG[0] // Qwen 3.5 0.8B
}
