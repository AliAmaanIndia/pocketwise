import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
)

let lastAuthRetryAfter: { seconds: number; capturedAt: number } | null = null

export function parseRetryAfterHeader(value: string | null): number | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null

  // Delta-seconds format (e.g., "60")
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed)
    return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null
  }

  // HTTP-date format (e.g., "Fri, 27 Nov 2026 16:30:00 GMT")
  const targetMs = Date.parse(trimmed)
  if (!Number.isNaN(targetMs)) {
    const diffSeconds = Math.ceil((targetMs - Date.now()) / 1000)
    return diffSeconds > 0 ? diffSeconds : null
  }

  return null
}

/**
 * Returns and clears the most recent Retry-After header captured from a
 * Supabase Auth HTTP response (valid for 15 seconds). Never touches tokens,
 * passwords, or response bodies.
 */
export function consumeLastAuthRetryAfterSeconds(): number | null {
  if (!lastAuthRetryAfter) return null
  const ageMs = Date.now() - lastAuthRetryAfter.capturedAt
  const seconds = lastAuthRetryAfter.seconds
  lastAuthRetryAfter = null
  if (ageMs > 15_000) return null
  return seconds
}

const authAwareFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init)
  try {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url
    if (url.includes('/auth/v1/')) {
      const retrySeconds = parseRetryAfterHeader(
        response.headers.get('retry-after')
      )
      if (retrySeconds !== null) {
        lastAuthRetryAfter = { seconds: retrySeconds, capturedAt: Date.now() }
      }
    }
  } catch {
    // Ignore header inspection errors gracefully
  }
  return response
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
      global: {
        fetch: authAwareFetch,
      },
    })
  : null
