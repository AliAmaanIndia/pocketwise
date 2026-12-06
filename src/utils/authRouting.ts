import type { AuthError } from '@supabase/supabase-js'
import { AuthScreen, AppScreen } from '../types'

export const APP_SCREEN_PATHS: Record<AppScreen, string> = {
  dashboard: '/dashboard',
  activity: '/activity',
  'add-expense': '/add-expense',
  'ask-pip': '/ask-pip',
  profile: '/profile',
  budgets: '/budgets',
  'savings-goals': '/savings-goals',
  insights: '/insights',
}

export const AUTH_SCREEN_PATHS: Record<AuthScreen, string> = {
  login: '/login',
  signup: '/signup',
  'forgot-password': '/forgot-password',
  'reset-password': '/reset-password',
}

export function parseAppScreenFromPath(pathname: string): AppScreen | null {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/' || normalized === '/dashboard') return 'dashboard'
  if (normalized === '/activity') return 'activity'
  if (normalized === '/add-expense') return 'add-expense'
  if (normalized === '/ask-pip') return 'ask-pip'
  if (normalized === '/profile') return 'profile'
  if (normalized === '/budgets') return 'budgets'
  if (normalized === '/savings-goals') return 'savings-goals'
  if (normalized === '/insights') return 'insights'
  return null
}

export function parseAuthScreenFromPath(pathname: string): AuthScreen | null {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/login') return 'login'
  if (normalized === '/signup') return 'signup'
  if (normalized === '/forgot-password') return 'forgot-password'
  if (normalized === '/reset-password') return 'reset-password'
  return null
}

export function pushPath(path: string, replace = false): void {
  const current = window.location.pathname
  if (current === path) return
  if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }
}

export interface ParsedAuthError {
  message: string
  code?: string
  status?: number
  retryAfterSeconds?: number
}

export function formatRetryDuration(seconds: number): string {
  const clamped = Math.max(1, Math.ceil(seconds))
  if (clamped < 60) {
    return `${clamped} ${clamped === 1 ? 'second' : 'seconds'}`
  }
  const minutes = Math.floor(clamped / 60)
  const remaining = clamped % 60
  if (remaining === 0) {
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  }
  return `${minutes}m ${remaining}s`
}

function extractRetrySecondsFromMessage(message: string): number | null {
  const match = message.match(/after\s+(\d+)\s*seconds?/i)
  if (!match) return null
  const parsed = Number(match[1])
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

export function parseAuthError(
  error: AuthError | { message: string; code?: string; status?: number } | string,
  headerRetryAfterSeconds?: number | null
): ParsedAuthError {
  const rawMessage = typeof error === 'string' ? error : error.message || ''
  const code =
    typeof error === 'string'
      ? undefined
      : typeof error.code === 'string' && error.code.trim()
        ? error.code.trim().toLowerCase()
        : undefined
  const status = typeof error === 'string' ? undefined : error.status
  const lower = rawMessage.toLowerCase()

  const retryAfterSeconds =
    headerRetryAfterSeconds ??
    extractRetrySecondsFromMessage(rawMessage) ??
    undefined

  // 1. Distinguish email sending rate limit from general request rate limit
  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('email rate limit exceeded')
  ) {
    const waitHint = retryAfterSeconds
      ? ` Please wait ${formatRetryDuration(retryAfterSeconds)} before requesting another email.`
      : ' Supabase’s default email sending limit resets periodically (typically hourly), so waiting a minute may not be enough.'
    return {
      code: code ?? 'over_email_send_rate_limit',
      status: status ?? 429,
      retryAfterSeconds,
      message: `Verification email limit reached.${waitHint} If you already requested an email, check your inbox and spam folder.`,
    }
  }

  if (
    code === 'over_request_rate_limit' ||
    status === 429 ||
    lower.includes('too many requests') ||
    lower.includes('for security purposes, you can only request this after') ||
    lower.includes('rate limit')
  ) {
    const waitText = retryAfterSeconds
      ? formatRetryDuration(retryAfterSeconds)
      : 'a moment'
    return {
      code: code ?? 'over_request_rate_limit',
      status: status ?? 429,
      retryAfterSeconds,
      message: `Too many requests were sent too quickly. Please wait ${waitText} and try again.`,
    }
  }

  if (code === 'over_sms_send_rate_limit') {
    return {
      code,
      status: status ?? 429,
      retryAfterSeconds,
      message: 'SMS verification limit reached. Please try again later.',
    }
  }

  // 2. Specific signup & account errors
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    lower.includes('user already registered')
  ) {
    return {
      code: code ?? 'user_already_exists',
      status,
      message:
        'An account with this email already exists. Try logging in or resetting your password.',
    }
  }

  if (
    code === 'email_address_invalid' ||
    lower.includes('email address') && lower.includes('invalid')
  ) {
    return {
      code: code ?? 'email_address_invalid',
      status,
      message:
        'That email address could not be accepted. Please check for typos or use a valid email address.',
    }
  }

  if (code === 'email_address_not_authorized') {
    return {
      code,
      status,
      message:
        'This email address is not authorized to receive verification emails on the current Supabase email setup.',
    }
  }

  if (code === 'signup_disabled' || code === 'email_provider_disabled') {
    return {
      code,
      status,
      message:
        'New student signups are currently disabled in Supabase Auth settings.',
    }
  }

  if (
    code === 'weak_password' ||
    lower.includes('password should be at least')
  ) {
    return {
      code: code ?? 'weak_password',
      status,
      message:
        'Your password is too weak. Use at least 8 characters with letters and numbers.',
    }
  }

  if (code === 'validation_failed') {
    return {
      code,
      status,
      message: 'Please check your input fields and make sure all details are valid.',
    }
  }

  // 3. Login, verification, and password-update errors
  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials')
  ) {
    return {
      code: code ?? 'invalid_credentials',
      status,
      message:
        'Incorrect email or password. Please double-check and try again.',
    }
  }

  if (
    code === 'email_not_confirmed' ||
    lower.includes('email not confirmed')
  ) {
    return {
      code: code ?? 'email_not_confirmed',
      status,
      message:
        'Please verify your email address first. Check your inbox or resend the verification email below.',
    }
  }

  if (code === 'same_password' || lower.includes('same password')) {
    return {
      code: code ?? 'same_password',
      status,
      message:
        'Please choose a new password different from your current password.',
    }
  }

  if (code === 'otp_expired' || lower.includes('expired')) {
    return {
      code: code ?? 'otp_expired',
      status,
      message:
        'This verification or password-reset link has expired. Please request a new one.',
    }
  }

  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    status === 0 ||
    (typeof status === 'number' && status >= 500)
  ) {
    return {
      code,
      status,
      message:
        'Unable to reach Supabase right now. Check your internet connection and try again shortly.',
    }
  }

  return {
    code,
    status,
    retryAfterSeconds,
    message: rawMessage || 'Something went wrong. Please try again.',
  }
}

export function formatAuthError(
  error: AuthError | { message: string; code?: string; status?: number } | string,
  headerRetryAfterSeconds?: number | null
): string {
  return parseAuthError(error, headerRetryAfterSeconds).message
}
