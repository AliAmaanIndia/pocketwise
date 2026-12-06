import { FormEvent, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudUpload,
  Database,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { syncProfileDisplayName } from '../services/financeService'
import { Expense, FinancialSummary, PocketWiseState, Screen } from '../types'
import { formatRetryDuration } from '../utils/authRouting'
import { formatDate, formatINR } from '../utils/format'

interface ProfileScreenProps {
  summary: FinancialSummary
  expenses: Expense[]
  profileDisplayName: string | null
  legacyLocalState: PocketWiseState | null
  importableLocalCount: number
  onNavigate: (screen: Screen) => void
  onNotify: (message: string) => void
  onDisplayNameSynced: (name: string) => void
  onOpenLocalImport: () => void
  onLogout: () => Promise<void>
  isLoggingOut: boolean
}

export function ProfileScreen({
  summary,
  expenses,
  profileDisplayName,
  legacyLocalState,
  importableLocalCount,
  onNavigate,
  onNotify,
  onDisplayNameSynced,
  onOpenLocalImport,
  onLogout,
  isLoggingOut,
}: ProfileScreenProps) {
  const { user, updateDisplayName, resendVerificationEmail } = useAuth()

  const currentDisplayName =
    profileDisplayName ||
    (user?.user_metadata?.display_name as string | undefined)?.trim() ||
    user?.email?.split('@')[0] ||
    'Student'

  const [isEditingName, setIsEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(currentDisplayName)
  const [nameError, setNameError] = useState<string | null>(null)
  const [isSavingName, setIsSavingName] = useState(false)

  const [actionError, setActionError] = useState<string | null>(null)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0)
  const resendingRef = useRef(false)
  const [showLocalPreview, setShowLocalPreview] = useState(false)

  useEffect(() => {
    if (resendCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldownSeconds])

  const isEmailVerified = Boolean(user?.email_confirmed_at)
  const memberSince = user?.created_at
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(user.created_at))
    : 'Recently'

  const localExpenses = legacyLocalState?.expenses ?? []
  const localSpentTotal = localExpenses.reduce((sum, e) => sum + e.amount, 0)

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    if (isSavingName || !user) return

    const trimmed = nameInput.trim()
    if (trimmed.length < 2) {
      setNameError('Display name must be at least 2 characters.')
      return
    }

    setNameError(null)
    setIsSavingName(true)
    try {
      const result = await updateDisplayName(trimmed)
      if (result.error) {
        setNameError(result.error)
        return
      }
      await syncProfileDisplayName(user.id, trimmed)
      onDisplayNameSynced(trimmed)
      setIsEditingName(false)
      onNotify('Profile display name updated.')
    } catch (err) {
      setNameError(
        err instanceof Error
          ? err.message
          : 'Could not save display name to profile.'
      )
    } finally {
      setIsSavingName(false)
    }
  }

  const handleLogout = async () => {
    setActionError(null)
    await onLogout()
  }

  const handleResendVerification = async () => {
    if (
      !user?.email ||
      resendingRef.current ||
      isResending ||
      resendCooldownSeconds > 0
    ) {
      return
    }
    resendingRef.current = true
    setIsResending(true)
    setActionError(null)
    try {
      const result = await resendVerificationEmail(user.email)
      if (result.error) {
        setActionError(result.error)
        setResendCooldownSeconds(Math.max(60, result.retryAfterSeconds ?? 0))
      } else {
        onNotify(`Verification email sent to ${user.email}.`)
        setResendCooldownSeconds(60)
      }
    } finally {
      resendingRef.current = false
      setIsResending(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mb-1 inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-teal-700 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Student Profile
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Manage your Supabase account, cloud sync, and optional local data import.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          {isLoggingOut ? 'Logging out...' : 'Log Out'}
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Account Identity Card */}
      <section
        aria-labelledby="account-details-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-sm">
              <UserCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="account-details-heading"
                className="text-lg font-extrabold text-slate-900"
              >
                {currentDisplayName}
              </h2>
              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {user?.email || 'No email'}
              </p>
            </div>
          </div>

          {!isEditingName && (
            <button
              type="button"
              onClick={() => {
                setNameInput(currentDisplayName)
                setNameError(null)
                setIsEditingName(true)
              }}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-center"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Name
            </button>
          )}
        </div>

        {isEditingName && (
          <form
            onSubmit={handleSaveName}
            className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
            noValidate
          >
            <label
              htmlFor="profile-display-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Display name
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="profile-display-name"
                type="text"
                maxLength={50}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value)
                  setNameError(null)
                }}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSavingName}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {isSavingName ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </div>
            {nameError && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                {nameError}
              </p>
            )}
          </form>
        )}

        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Email Verification
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                  isEmailVerified ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                {isEmailVerified ? 'Verified' : 'Pending verification'}
              </span>
              {!isEmailVerified && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={isResending || resendCooldownSeconds > 0}
                  className="text-xs font-bold text-teal-700 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isResending
                    ? 'Sending...'
                    : resendCooldownSeconds > 0
                      ? `Wait ${formatRetryDuration(resendCooldownSeconds)}`
                      : 'Resend'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Account Created
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
              {memberSince}
            </p>
          </div>
        </div>
      </section>

      {/* Cloud Sync Summary */}
      <section
        aria-labelledby="cloud-sync-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-teal-300">
            <Cloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="cloud-sync-heading"
              className="text-base font-bold text-slate-900"
            >
              Your Supabase Cloud Account
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Private records synced strictly to your signed-in account. When you
              log out, cached data is cleared immediately from memory.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-center">
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Cloud Entries
            </p>
            <p className="text-base font-extrabold text-slate-900">
              {expenses.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Total Spent
            </p>
            <p className="text-base font-extrabold text-slate-900">
              {formatINR(summary.totalSpent)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Monthly Budget
            </p>
            <p className="text-base font-extrabold text-teal-700">
              {formatINR(summary.monthlyBudget)}
            </p>
          </div>
        </div>
      </section>

      {/* Preserved Device-Local Backup & Optional One-Time Import */}
      <section
        aria-labelledby="local-data-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="local-data-heading"
              className="text-base font-bold text-slate-900"
            >
              Device-Local Backup &amp; One-Time Import
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Pre-cloud <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">localStorage</code>{' '}
              records are never automatically imported or deleted. You can review
              them below and explicitly import only records that belong to you.
            </p>
          </div>
        </div>

        {!legacyLocalState ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            No pre-cloud device-local records found in this browser.
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-center">
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Local Entries
                </p>
                <p className="text-base font-extrabold text-slate-900">
                  {localExpenses.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Local Total
                </p>
                <p className="text-base font-extrabold text-slate-900">
                  {formatINR(localSpentTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Not Yet Imported
                </p>
                <p className="text-base font-extrabold text-teal-700">
                  {importableLocalCount}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onOpenLocalImport}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                Review &amp; Import Local Data
              </button>
              <button
                type="button"
                onClick={() => setShowLocalPreview((prev) => !prev)}
                aria-expanded={showLocalPreview}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Quick Preview</span>
                {showLocalPreview ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                )}
              </button>
            </div>

            {showLocalPreview && (
              <div className="mt-3 max-h-52 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                {localExpenses.length === 0 ? (
                  <p className="py-2 text-center text-xs text-slate-500">
                    No local expenses saved on this device.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200/70 text-xs">
                    {localExpenses.map((exp) => (
                      <li
                        key={exp.id}
                        className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800">
                            {exp.category}
                          </span>
                          {exp.isDemo && (
                            <span className="ml-1.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                              Demo
                            </span>
                          )}
                          <p className="truncate text-[11px] text-slate-500">
                            {exp.note || 'No note'} · {formatDate(exp.date)}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-slate-900">
                          {formatINR(exp.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Security Summary Footer */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        <span>
          Protected by Supabase Auth &amp; Row Level Security. PocketWise never
          stores your password or another user&apos;s cloud records in browser
          storage.
        </span>
      </div>
    </div>
  )
}
