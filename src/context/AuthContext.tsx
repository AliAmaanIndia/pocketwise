import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import type { AuthError, EmailOtpType, Session, User } from '@supabase/supabase-js'
import { formatAuthError, parseAuthError } from '../utils/authRouting'
import {
  getAuthRedirectUrl,
  isNativePlatform,
  isValidMobileAuthCallbackUrl,
} from '../utils/mobile'
import {
  consumeLastAuthRetryAfterSeconds,
  isSupabaseConfigured,
  supabase,
} from '../utils/supabase'

export interface AuthResult {
  error?: string
  errorCode?: string
  errorStatus?: number
  retryAfterSeconds?: number
  needsEmailVerification?: boolean
  duplicateEmail?: boolean
}

interface AuthContextValue {
  user: User | null
  session: Session | null
  isLoading: boolean
  isConfigured: boolean
  isPasswordRecovery: boolean
  authBanner: { type: 'success' | 'error'; message: string } | null
  clearAuthBanner: () => void
  clearPasswordRecovery: () => void
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<AuthResult>
  signOut: () => Promise<AuthResult>
  resendVerificationEmail: (email: string) => Promise<AuthResult>
  sendPasswordReset: (email: string) => Promise<AuthResult>
  updatePassword: (newPassword: string) => Promise<AuthResult>
  updateDisplayName: (displayName: string) => Promise<AuthResult>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function hasRecoveryParamsInUrl(): boolean {
  const hash = window.location.hash.toLowerCase()
  const search = window.location.search.toLowerCase()
  return (
    hash.includes('type=recovery') ||
    search.includes('type=recovery') ||
    window.location.pathname.replace(/\/+$/, '') === '/reset-password'
  )
}

function getAuthUrlError(): { message: string; code?: string } | null {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const searchParams = new URLSearchParams(window.location.search)
  const message =
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error')
  if (!message) return null
  const code =
    hashParams.get('error_code') || searchParams.get('error_code') || undefined
  return { message: message.replace(/\+/g, ' '), code }
}

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
])

function toAuthErrorResult(action: string, error: AuthError): AuthResult {
  const headerRetryAfter = consumeLastAuthRetryAfterSeconds()
  const parsed = parseAuthError(error, headerRetryAfter)

  // Log only non-sensitive diagnostics in dev (no passwords, tokens, or emails)
  if (import.meta.env.DEV) {
    console.warn('[PocketWise Auth]', {
      action,
      code: parsed.code ?? 'unknown',
      status: parsed.status ?? null,
      retryAfterSeconds: parsed.retryAfterSeconds ?? null,
    })
  }

  return {
    error: parsed.message,
    errorCode: parsed.code,
    errorStatus: parsed.status,
    retryAfterSeconds: parsed.retryAfterSeconds,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() =>
    hasRecoveryParamsInUrl()
  )
  const [authBanner, setAuthBanner] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const processedCallbacksRef = useRef<Set<string>>(new Set())
  const manualSignOutRef = useRef(false)
  const hadActiveSessionRef = useRef(false)

  const processMobileAuthCallback = useCallback(async (rawUrl: string) => {
    if (!supabase) return
    if (!isValidMobileAuthCallbackUrl(rawUrl)) return
    if (processedCallbacksRef.current.has(rawUrl)) return
    processedCallbacksRef.current.add(rawUrl)

    try {
      const parsed = new URL(rawUrl)
      const searchParams = parsed.searchParams
      const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''))

      const errMsg =
        hashParams.get('error_description') ||
        searchParams.get('error_description') ||
        hashParams.get('error') ||
        searchParams.get('error')
      if (errMsg) {
        const errCode =
          hashParams.get('error_code') ||
          searchParams.get('error_code') ||
          undefined
        setAuthBanner({
          type: 'error',
          message: formatAuthError({
            message: errMsg.replace(/\+/g, ' '),
            code: errCode,
          }),
        })
        return
      }

      const callbackType = (
        hashParams.get('type') ||
        searchParams.get('type') ||
        ''
      ).toLowerCase()
      const code = searchParams.get('code')
      const tokenHash = searchParams.get('token_hash')
      const accessToken = hashParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token')

      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code)
        if (error) {
          setAuthBanner({ type: 'error', message: formatAuthError(error) })
          return
        }
        setSession(data.session)
        setUser(data.session?.user ?? null)
        if (callbackType === 'recovery') {
          setIsPasswordRecovery(true)
        } else if (data.session) {
          setAuthBanner({
            type: 'success',
            message: 'Email verified! Welcome to PocketWise.',
          })
        }
        return
      }

      if (
        tokenHash &&
        VALID_EMAIL_OTP_TYPES.has(callbackType as EmailOtpType)
      ) {
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: callbackType as EmailOtpType,
        })
        if (error) {
          setAuthBanner({ type: 'error', message: formatAuthError(error) })
          return
        }
        setSession(data.session)
        setUser(data.session?.user ?? null)
        if (callbackType === 'recovery') {
          setIsPasswordRecovery(true)
        } else {
          setAuthBanner({
            type: 'success',
            message: 'Email verified! Welcome to PocketWise.',
          })
        }
        return
      }

      if (accessToken && refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        })
        if (error) {
          setAuthBanner({ type: 'error', message: formatAuthError(error) })
          return
        }
        setSession(data.session)
        setUser(data.session?.user ?? null)
        if (callbackType === 'recovery') {
          setIsPasswordRecovery(true)
        } else {
          setAuthBanner({
            type: 'success',
            message: 'Email verified! Welcome to PocketWise.',
          })
        }
      }
    } catch {
      setAuthBanner({
        type: 'error',
        message:
          'Could not complete authentication from the link. Please request a fresh email or log in.',
      })
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false)
      return
    }

    let mounted = true
    let removeUrlListener: (() => void) | undefined
    let removeStateListener: (() => void) | undefined

    const urlError = getAuthUrlError()
    if (urlError) {
      setAuthBanner({
        type: 'error',
        message: formatAuthError(urlError),
      })
    }

    const hashLower = window.location.hash.toLowerCase()
    const searchLower = window.location.search.toLowerCase()
    const isSignupCallback =
      hashLower.includes('type=signup') || searchLower.includes('type=signup')

    const bootstrapSession = async () => {
      try {
        // Cold-start native Android deep link (com.pocketwise.app://auth/callback)
        if (isNativePlatform()) {
          try {
            const launch = await CapacitorApp.getLaunchUrl()
            if (launch?.url) {
              await processMobileAuthCallback(launch.url)
            }
          } catch {
            // Non-fatal if no launch URL is present
          }
        }

        const { data, error } = await supabase!.auth.getSession()
        if (!mounted) return
        if (error) {
          setAuthBanner({
            type: 'error',
            message: formatAuthError(error),
          })
        } else {
          setSession(data.session)
          setUser(data.session?.user ?? null)
          hadActiveSessionRef.current = Boolean(data.session)
          if (isSignupCallback && data.session) {
            setAuthBanner({
              type: 'success',
              message: 'Email verified! Welcome to PocketWise.',
            })
          }
        }
      } catch {
        if (!mounted) return
        setAuthBanner({
          type: 'error',
          message:
            'Could not verify your session right now. Please try logging in.',
        })
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    void bootstrapSession()

    // Already-running native Android deep links & foreground session refresh
    if (isNativePlatform()) {
      void CapacitorApp.addListener('appUrlOpen', ({ url }) => {
        if (url) {
          void processMobileAuthCallback(url)
        }
      }).then((handle) => {
        removeUrlListener = () => {
          void handle.remove()
        }
      })

      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!supabase) return
        if (isActive) {
          void supabase.auth.startAutoRefresh()
        } else {
          void supabase.auth.stopAutoRefresh()
        }
      }).then((handle) => {
        removeStateListener = () => {
          void handle.remove()
        }
      })
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      const wasSignedIn = hadActiveSessionRef.current
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      hadActiveSessionRef.current = Boolean(nextSession)
      setIsLoading(false)

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false)
        if (wasSignedIn && !manualSignOutRef.current) {
          setAuthBanner({
            type: 'error',
            message: 'Your session expired. Please log in again.',
          })
        }
        manualSignOutRef.current = false
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
      removeUrlListener?.()
      removeStateListener?.()
    }
  }, [processMobileAuthCallback])

  const clearAuthBanner = useCallback(() => setAuthBanner(null), [])
  const clearPasswordRecovery = useCallback(
    () => setIsPasswordRecovery(false),
    []
  )

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return {
          error:
            'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
        }
      }
      consumeLastAuthRetryAfterSeconds()
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        return toAuthErrorResult('signIn', error)
      }
      setIsPasswordRecovery(false)
      return {}
    },
    []
  )

  const signUp = useCallback(
    async (
      displayName: string,
      email: string,
      password: string
    ): Promise<AuthResult> => {
      if (!supabase) {
        return {
          error:
            'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
        }
      }
      const trimmedEmail = email.trim()
      const trimmedName = displayName.trim()
      consumeLastAuthRetryAfterSeconds()

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            display_name: trimmedName,
          },
          emailRedirectTo: getAuthRedirectUrl('/login'),
        },
      })

      if (error) {
        return toAuthErrorResult('signUp', error)
      }

      // Supabase returns an empty identities array if the email already exists
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          duplicateEmail: true,
          errorCode: 'user_already_exists',
          error:
            'An account with this email already exists. Try logging in or resetting your password.',
        }
      }

      if (!data.session) {
        return { needsEmailVerification: true }
      }

      return {}
    },
    []
  )

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return {}
    manualSignOutRef.current = true
    const { error } = await supabase.auth.signOut()
    if (error) {
      manualSignOutRef.current = false
      return toAuthErrorResult('signOut', error)
    }
    setIsPasswordRecovery(false)
    return {}
  }, [])

  const resendVerificationEmail = useCallback(
    async (email: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: 'Supabase is not configured.' }
      }
      consumeLastAuthRetryAfterSeconds()
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: getAuthRedirectUrl('/login'),
        },
      })
      if (error) {
        return toAuthErrorResult('resendVerificationEmail', error)
      }
      return {}
    },
    []
  )

  const sendPasswordReset = useCallback(
    async (email: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: 'Supabase is not configured.' }
      }
      consumeLastAuthRetryAfterSeconds()
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: getAuthRedirectUrl('/reset-password'),
        }
      )
      if (error) {
        return toAuthErrorResult('sendPasswordReset', error)
      }
      return {}
    },
    []
  )

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: 'Supabase is not configured.' }
      }
      consumeLastAuthRetryAfterSeconds()
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      })
      if (error) {
        return toAuthErrorResult('updatePassword', error)
      }
      setIsPasswordRecovery(false)
      return {}
    },
    []
  )

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: 'Supabase is not configured.' }
      }
      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: displayName.trim() },
      })
      if (error) {
        return toAuthErrorResult('updateDisplayName', error)
      }
      if (data.user) {
        setUser(data.user)
      }
      return {}
    },
    []
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isLoading,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      authBanner,
      clearAuthBanner,
      clearPasswordRecovery,
      signIn,
      signUp,
      signOut,
      resendVerificationEmail,
      sendPasswordReset,
      updatePassword,
      updateDisplayName,
    }),
    [
      user,
      session,
      isLoading,
      isPasswordRecovery,
      authBanner,
      clearAuthBanner,
      clearPasswordRecovery,
      signIn,
      signUp,
      signOut,
      resendVerificationEmail,
      sendPasswordReset,
      updatePassword,
      updateDisplayName,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
