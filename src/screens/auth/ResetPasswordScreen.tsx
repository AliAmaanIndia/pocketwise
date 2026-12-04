import { FormEvent, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
} from 'lucide-react'
import { AuthLayout } from '../../components/AuthLayout'
import { useAuth } from '../../context/AuthContext'
import { AuthScreen } from '../../types'

interface ResetPasswordScreenProps {
  onNavigateAuth: (screen: AuthScreen) => void
  onPasswordUpdated: () => void
}

export function ResetPasswordScreen({
  onNavigateAuth,
  onPasswordUpdated,
}: ResetPasswordScreenProps) {
  const { session, updatePassword, clearPasswordRecovery } = useAuth()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{
    newPassword?: string
    confirmPassword?: string
  }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isComplete, setIsComplete] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    setFormError(null)
    const errors: { newPassword?: string; confirmPassword?: string } = {}

    if (!newPassword) {
      errors.newPassword = 'Please enter a new password.'
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters long.'
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.'
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)
    try {
      const result = await updatePassword(newPassword)
      if (result.error) {
        setFormError(result.error)
      } else {
        setIsComplete(true)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong new password for your PocketWise account."
    >
      {isComplete ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-2xl border border-teal-200 bg-teal-50/80 p-5 text-center"
          >
            <CheckCircle2
              className="mx-auto h-9 w-9 text-teal-600"
              aria-hidden="true"
            />
            <h2 className="mt-2.5 text-sm font-bold text-slate-900">
              Password updated!
            </h2>
            <p className="mt-1 text-xs text-slate-700">
              Your password has been securely updated via Supabase Auth.
            </p>
          </div>
          <button
            type="button"
            onClick={onPasswordUpdated}
            className="w-full rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            Continue to PocketWise
          </button>
        </div>
      ) : !session ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-950"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>
              Your password reset link is missing or has expired. Please request
              a fresh reset email to set a new password.
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                clearPasswordRecovery()
                onNavigateAuth('forgot-password')
              }}
              className="w-full rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Request New Reset Link
            </button>
            <button
              type="button"
              onClick={() => {
                clearPasswordRecovery()
                onNavigateAuth('login')
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Log In
            </button>
          </div>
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
              htmlFor="reset-new-password"
              className="block text-sm font-semibold text-slate-800"
            >
              New password
            </label>
            <div className="relative mt-1.5">
              <input
                id="reset-new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }))
                  setFormError(null)
                }}
                placeholder="At least 8 characters"
                aria-invalid={Boolean(fieldErrors.newPassword)}
                className={`w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  fieldErrors.newPassword
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                {showNew ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.newPassword && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                {fieldErrors.newPassword}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-semibold text-slate-800"
            >
              Confirm new password
            </label>
            <div className="relative mt-1.5">
              <input
                id="reset-confirm-password"
                type={showConfirm ? 'text' : 'password'}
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
                placeholder="Re-enter your new password"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                className={`w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  fieldErrors.confirmPassword
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting ? 'Updating password...' : 'Update Password'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
