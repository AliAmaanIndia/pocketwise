import { FormEvent, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  RefreshCw,
  UserPlus,
} from 'lucide-react'
import { AuthLayout } from '../../components/AuthLayout'
import { useAuth } from '../../context/AuthContext'
import { AuthScreen } from '../../types'
import { formatRetryDuration } from '../../utils/authRouting'

interface SignupScreenProps {
  onNavigateAuth: (screen: AuthScreen) => void
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DEFAULT_RESEND_COOLDOWN_SECONDS = 60

export function SignupScreen({ onNavigateAuth }: SignupScreenProps) {
  const { signUp, resendVerificationEmail } = useAuth()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [fieldErrors, setFieldErrors] = useState<{
    displayName?: string
    email?: string
    password?: string
    confirmPassword?: string
  }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [signupCooldownSeconds, setSignupCooldownSeconds] = useState(0)

  // Post-signup email verification state
  const [verificationEmailSent, setVerificationEmailSent] = useState<
    string | null
  >(null)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0)
  const [resendStatus, setResendStatus] = useState<string | null>(null)

  // Synchronous locks to prevent rapid double-click / Enter duplicate submissions
  const submittingRef = useRef(false)
  const resendingRef = useRef(false)

  useEffect(() => {
    if (signupCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setSignupCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [signupCooldownSeconds])

  useEffect(() => {
    if (resendCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldownSeconds])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isSubmitting || signupCooldownSeconds > 0) {
      return
    }

    setFormError(null)
    const errors: {
      displayName?: string
      email?: string
      password?: string
      confirmPassword?: string
    } = {}

    if (!displayName.trim()) {
      errors.displayName = 'Please enter your display name.'
    } else if (displayName.trim().length < 2) {
      errors.displayName = 'Display name must be at least 2 characters.'
    }

    if (!email.trim()) {
      errors.email = 'Please enter your email address.'
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }

    if (!password) {
      errors.password = 'Please create a password.'
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.'
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.'
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await signUp(displayName, email, password)
      if (result.error) {
        setFormError(result.error)
        if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
          setSignupCooldownSeconds(result.retryAfterSeconds)
        } else if (result.errorCode === 'over_email_send_rate_limit') {
          setSignupCooldownSeconds(DEFAULT_RESEND_COOLDOWN_SECONDS)
        }
      } else if (result.needsEmailVerification) {
        setVerificationEmailSent(email.trim())
        setResendCooldownSeconds(DEFAULT_RESEND_COOLDOWN_SECONDS)
      }
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    if (
      !verificationEmailSent ||
      resendingRef.current ||
      isResending ||
      resendCooldownSeconds > 0
    ) {
      return
    }
    resendingRef.current = true
    setIsResending(true)
    setResendStatus(null)
    setFormError(null)
    try {
      const result = await resendVerificationEmail(verificationEmailSent)
      if (result.error) {
        setFormError(result.error)
        setResendCooldownSeconds(
          Math.max(
            DEFAULT_RESEND_COOLDOWN_SECONDS,
            result.retryAfterSeconds ?? 0
          )
        )
      } else {
        setResendStatus(
          'Verification link resent! Check your inbox and spam folder.'
        )
        setResendCooldownSeconds(DEFAULT_RESEND_COOLDOWN_SECONDS)
      }
    } finally {
      resendingRef.current = false
      setIsResending(false)
    }
  }

  if (verificationEmailSent) {
    const resendDisabled = isResending || resendCooldownSeconds > 0
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="One quick step before you enter PocketWise."
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-2xl border border-teal-200 bg-teal-50/70 p-5 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-xs">
              <MailCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Check your inbox
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              We sent a verification link to{' '}
              <strong className="font-bold text-slate-900">
                {verificationEmailSent}
              </strong>
              . Click the link in that email to confirm your account, then log in.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          {resendStatus && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{resendStatus}</span>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Go to Log In
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={resendDisabled}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              {isResending ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isResending
                ? 'Resending...'
                : resendCooldownSeconds > 0
                  ? `Resend available in ${formatRetryDuration(resendCooldownSeconds)}`
                  : 'Resend verification email'}
            </button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  const submitDisabled = isSubmitting || signupCooldownSeconds > 0

  return (
    <AuthLayout
      title="Create your student account"
      subtitle="Track pocket money smarter with a personal PocketWise login."
      footer={
        <>
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="rounded font-bold text-teal-700 hover:text-teal-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            Log in
          </button>
        </>
      }
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Display Name */}
        <div>
          <label
            htmlFor="signup-name"
            className="block text-sm font-semibold text-slate-800"
          >
            Display name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            maxLength={50}
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value)
              setFieldErrors((prev) => ({ ...prev, displayName: undefined }))
              setFormError(null)
            }}
            placeholder="e.g., Amaan Ali"
            aria-invalid={Boolean(fieldErrors.displayName)}
            aria-describedby={
              fieldErrors.displayName ? 'signup-name-error' : undefined
            }
            className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              fieldErrors.displayName
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
            }`}
            required
          />
          {fieldErrors.displayName && (
            <p
              id="signup-name-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.displayName}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="signup-email"
            className="block text-sm font-semibold text-slate-800"
          >
            Email address
          </label>
          <input
            id="signup-email"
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
            aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
            className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              fieldErrors.email
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
            }`}
            required
          />
          {fieldErrors.email && (
            <p
              id="signup-email-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="signup-password"
            className="block text-sm font-semibold text-slate-800"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setFieldErrors((prev) => ({ ...prev, password: undefined }))
                setFormError(null)
              }}
              placeholder="At least 8 characters"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password
                  ? 'signup-password-error'
                  : 'signup-password-hint'
              }
              className={`w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                fieldErrors.password
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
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
          {fieldErrors.password ? (
            <p
              id="signup-password-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.password}
            </p>
          ) : (
            <p
              id="signup-password-hint"
              className="mt-1 text-[11px] text-slate-500"
            >
              Use at least 8 characters with letters and numbers.
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="signup-confirm-password"
            className="block text-sm font-semibold text-slate-800"
          >
            Confirm password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }))
                setFormError(null)
              }}
              placeholder="Re-enter your password"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword
                  ? 'signup-confirm-error'
                  : undefined
              }
              className={`w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                fieldErrors.confirmPassword
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? 'Hide confirm password'
                  : 'Show confirm password'
              }
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p
              id="signup-confirm-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-rose-600"
            >
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitDisabled}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting
            ? 'Creating account...'
            : signupCooldownSeconds > 0
              ? `Try again in ${formatRetryDuration(signupCooldownSeconds)}`
              : 'Create Account'}
        </button>
      </form>
    </AuthLayout>
  )
}
