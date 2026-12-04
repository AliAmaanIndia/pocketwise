import { FormEvent, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
} from 'lucide-react'
import { AuthLayout } from '../../components/AuthLayout'
import { useAuth } from '../../context/AuthContext'
import { AuthScreen } from '../../types'
import { formatRetryDuration } from '../../utils/authRouting'

interface ForgotPasswordScreenProps {
  onNavigateAuth: (screen: AuthScreen) => void
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPasswordScreen({
  onNavigateAuth,
}: ForgotPasswordScreenProps) {
  const { sendPasswordReset } = useAuth()

  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (cooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldownSeconds])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isSubmitting || cooldownSeconds > 0) return

    setFormError(null)
    if (!email.trim()) {
      setEmailError('Please enter your account email address.')
      return
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setEmailError('Please enter a valid email address.')
      return
    }

    setEmailError(null)
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await sendPasswordReset(email)
      if (result.error) {
        setFormError(result.error)
        if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
          setCooldownSeconds(result.retryAfterSeconds)
        } else if (result.errorCode === 'over_email_send_rate_limit') {
          setCooldownSeconds(60)
        }
      } else {
        setSentTo(email.trim())
      }
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your registered email and we'll send you a secure password reset link."
      footer={
        sentTo ? undefined : (
          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Log In
          </button>
        )
      }
    >
      {sentTo ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-2xl border border-teal-200 bg-teal-50/80 p-4 text-center"
          >
            <CheckCircle2
              className="mx-auto h-9 w-9 text-teal-600"
              aria-hidden="true"
            />
            <h2 className="mt-2.5 text-sm font-bold text-slate-900">
              Reset link sent!
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              If an account exists for{' '}
              <strong className="font-semibold text-slate-900">{sentTo}</strong>,
              check your inbox (and spam folder) for a Supabase password reset
              link. Opening it will bring you straight to the Reset Password
              screen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            Return to Log In
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-semibold text-slate-800"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailError(null)
                setFormError(null)
              }}
              placeholder="you@student.edu"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'forgot-email-error' : undefined}
              className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                emailError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
              }`}
              required
            />
            {emailError && (
              <p
                id="forgot-email-error"
                role="alert"
                className="mt-1.5 text-xs font-semibold text-rose-600"
              >
                {emailError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || cooldownSeconds > 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting
              ? 'Sending reset link...'
              : cooldownSeconds > 0
                ? `Try again in ${formatRetryDuration(cooldownSeconds)}`
                : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
