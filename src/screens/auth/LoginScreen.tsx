import { FormEvent, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Mail,
} from 'lucide-react'
import { AuthLayout } from '../../components/AuthLayout'
import { useAuth } from '../../context/AuthContext'
import { AuthScreen } from '../../types'
import { formatRetryDuration } from '../../utils/authRouting'

interface LoginScreenProps {
  onNavigateAuth: (screen: AuthScreen) => void
  redirectNotice?: string | null
  successNotice?: string | null
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DEFAULT_RESEND_COOLDOWN_SECONDS = 60

export function LoginScreen({
  onNavigateAuth,
  redirectNotice,
  successNotice,
}: LoginScreenProps) {
  const { signIn, resendVerificationEmail, authBanner, clearAuthBanner } =
    useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string
    password?: string
  }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [formErrorCode, setFormErrorCode] = useState<string | undefined>(
    undefined
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  const submittingRef = useRef(false)
  const resendingRef = useRef(false)

  useEffect(() => {
    if (resendCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldownSeconds])

  const showResendOption =
    (formErrorCode === 'email_not_confirmed' ||
      Boolean(formError?.toLowerCase().includes('verify your email'))) &&
    EMAIL_REGEX.test(email.trim())

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isSubmitting) return

    clearAuthBanner()
    setFormError(null)
    setFormErrorCode(undefined)
    setResendMessage(null)

    const errors: { email?: string; password?: string } = {}
    if (!email.trim()) {
      errors.email = 'Please enter your email address.'
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }

    if (!password) {
      errors.password = 'Please enter your password.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await signIn(email, password)
      if (result.error) {
        setFormError(result.error)
        setFormErrorCode(result.errorCode)
      }
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    if (
      resendingRef.current ||
      isResending ||
      resendCooldownSeconds > 0 ||
      !email.trim()
    ) {
      return
    }
    resendingRef.current = true
    setIsResending(true)
    setResendMessage(null)
    try {
      const result = await resendVerificationEmail(email)
      if (result.error) {
        setFormError(result.error)
        setFormErrorCode(result.errorCode)
        setResendCooldownSeconds(
          Math.max(
            DEFAULT_RESEND_COOLDOWN_SECONDS,
            result.retryAfterSeconds ?? 0
          )
        )
      } else {
        setResendMessage(
          `Verification email resent to ${email.trim()}. Please check your inbox and spam folder.`
        )
        setResendCooldownSeconds(DEFAULT_RESEND_COOLDOWN_SECONDS)
      }
    } finally {
      resendingRef.current = false
      setIsResending(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to access your PocketWise budget and insights."
      footer={
        <>
          New to PocketWise?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('signup')}
            className="font-bold text-[#367E50] hover:text-[#216B3F] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] rounded"
          >
            Create a student account
          </button>
        </>
      }
    >
      {/* Redirect or Auth Status Notices */}
      {redirectNotice && !formError && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-3 text-xs font-medium text-slate-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
            aria-hidden="true"
          />
          <span>{redirectNotice}</span>
        </div>
      )}

      {(successNotice || authBanner?.type === 'success') && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-xs font-semibold text-teal-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <span>{successNotice || authBanner?.message}</span>
        </div>
      )}

      {authBanner?.type === 'error' && !formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <span>{authBanner.message}</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 space-y-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
          {showResendOption && (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending || resendCooldownSeconds > 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isResending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isResending
                ? 'Sending...'
                : resendCooldownSeconds > 0
                  ? `Resend in ${formatRetryDuration(resendCooldownSeconds)}`
                  : 'Resend verification email'}
            </button>
          )}
        </div>
      )}

      {resendMessage && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-xs font-semibold text-teal-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <span>{resendMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-slate-800"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setFieldErrors((prev) => ({ ...prev, email: undefined }))
              setFormError(null)
            }}
            placeholder="you@student.edu"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={`mt-1.5 w-full rounded-2xl border-[1.5px] bg-white px-4 py-3 text-sm text-[#263B30] placeholder:text-[#7F9688] focus:outline-none focus:ring-2 ${
              fieldErrors.email
                ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20'
                : 'border-[#D0E8D8] focus:border-[#367E50] focus:ring-[#367E50]/20'
            }`}
            required
          />
          {fieldErrors.email && (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-slate-800"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => onNavigateAuth('forgot-password')}
              className="text-xs font-semibold text-[#367E50] hover:text-[#216B3F] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] rounded"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setFieldErrors((prev) => ({ ...prev, password: undefined }))
                setFormError(null)
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'login-password-error' : undefined
              }
              className={`w-full rounded-2xl border-[1.5px] bg-white py-3 pl-4 pr-11 text-sm text-[#263B30] placeholder:text-[#7F9688] focus:outline-none focus:ring-2 ${
                fieldErrors.password
                  ? 'border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20'
                  : 'border-[#D0E8D8] focus:border-[#367E50] focus:ring-[#367E50]/20'
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p
              id="login-password-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="play-btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 font-display text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? 'Logging in...' : 'Log In'}
        </button>
      </form>
    </AuthLayout>
  )
}
