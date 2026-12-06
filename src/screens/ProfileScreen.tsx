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
  Cpu,
  Database,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { getAllPipProviderStatuses } from '../ai/pipOrchestrator'
import { PipPrivacyConsent, PipProviderStatus } from '../ai/types'
import { PipCharacter } from '../components/pip/PipCharacter'
import { PlayButton, PlayCard } from '../components/ui/PlayUI'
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
  pipConsent: PipPrivacyConsent
  pipMessageCount: number
  pipSavedPlanCount: number
  onPipConsentChange: (next: PipPrivacyConsent) => void
  onClearPipHistory: () => void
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
  pipConsent,
  pipMessageCount,
  pipSavedPlanCount,
  onPipConsentChange,
  onClearPipHistory,
  onNavigate,
  onNotify,
  onDisplayNameSynced,
  onOpenLocalImport,
  onLogout,
  isLoggingOut,
}: ProfileScreenProps) {
  const { user, updateDisplayName, resendVerificationEmail, sendPasswordReset } =
    useAuth()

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
  const [isSendingReset, setIsSendingReset] = useState(false)
  const [resetCooldownSeconds, setResetCooldownSeconds] = useState(0)
  const [showLocalPreview, setShowLocalPreview] = useState(false)
  const [providerStatuses, setProviderStatuses] = useState<PipProviderStatus[]>([])

  const resendingRef = useRef(false)
  const resetRef = useRef(false)

  useEffect(() => {
    void getAllPipProviderStatuses().then(setProviderStatuses)
  }, [])

  useEffect(() => {
    if (resendCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldownSeconds])

  useEffect(() => {
    if (resetCooldownSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResetCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resetCooldownSeconds])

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

  const handleSendPasswordReset = async () => {
    if (
      !user?.email ||
      resetRef.current ||
      isSendingReset ||
      resetCooldownSeconds > 0
    ) {
      return
    }
    resetRef.current = true
    setIsSendingReset(true)
    setActionError(null)
    try {
      const result = await sendPasswordReset(user.email)
      if (result.error) {
        setActionError(result.error)
        setResetCooldownSeconds(Math.max(60, result.retryAfterSeconds ?? 0))
      } else {
        onNotify(`Password reset link sent to ${user.email}.`)
        setResetCooldownSeconds(60)
      }
    } finally {
      resetRef.current = false
      setIsSendingReset(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#367E50] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </button>
          <h1 className="font-display text-2xl font-bold text-[#263B30]">
            Profile &amp; Privacy
          </h1>
          <p className="text-xs text-[#4D6357] sm:text-sm">
            Account identity, Pip privacy permissions, local AI status, and cloud sync.
          </p>
        </div>

        <PlayButton
          variant="danger"
          size="sm"
          loading={isLoggingOut}
          icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void onLogout()}
        >
          {isLoggingOut ? 'Logging out...' : 'Log Out'}
        </PlayButton>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-4 py-3 text-xs font-semibold text-[#BA1A1A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Account Identity Card */}
      <PlayCard tone="white" className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#9ADCA9] bg-[#B9EBC5]">
              <PipCharacter expression="happy" size="xs" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-[#263B30]">
                {currentDisplayName}
              </h2>
              <p className="flex items-center gap-1.5 truncate text-xs text-[#4D6357]">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
              className="play-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-full px-4 py-1.5 text-xs font-semibold sm:self-center"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Name
            </button>
          )}
        </div>

        {isEditingName && (
          <form
            onSubmit={handleSaveName}
            className="mt-4 rounded-2xl border border-[#D0E8D8] bg-[#FFF9F0] p-4"
            noValidate
          >
            <label
              htmlFor="profile-display-name"
              className="block text-xs font-semibold text-[#263B30]"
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
                className="flex-1 rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white px-4 py-2.5 text-sm text-[#263B30] focus:border-[#367E50] focus:outline-none"
              />
              <div className="flex gap-2">
                <PlayButton type="submit" size="sm" loading={isSavingName}>
                  Save
                </PlayButton>
                <PlayButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsEditingName(false)}
                >
                  Cancel
                </PlayButton>
              </div>
            </div>
            {nameError && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-[#BA1A1A]">
                {nameError}
              </p>
            )}
          </form>
        )}

        <div className="mt-5 grid gap-3 border-t border-[#EEF2EB] pt-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#FFF9F0] p-3.5 border border-[#E3EBDF]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4D6357]">
              Email Verification
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 font-display text-sm font-bold ${
                  isEmailVerified ? 'text-[#367E50]' : 'text-[#755A1C]'
                }`}
              >
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                {isEmailVerified ? 'Verified' : 'Pending'}
              </span>
              {!isEmailVerified && (
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  disabled={isResending || resendCooldownSeconds > 0}
                  className="text-xs font-bold text-[#367E50] hover:underline disabled:opacity-50"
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

          <div className="rounded-2xl bg-[#FFF9F0] p-3.5 border border-[#E3EBDF]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4D6357]">
              Member Since
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-bold text-[#263B30]">
              <Calendar className="h-4 w-4 text-[#4D6357]" aria-hidden="true" />
              {memberSince}
            </p>
          </div>
        </div>

        {/* Password Recovery Access */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3EBDF] bg-[#F6F0E7] px-4 py-3 text-xs">
          <span className="font-semibold text-[#263B30]">
            Need to update your password?
          </span>
          <button
            type="button"
            disabled={isSendingReset || resetCooldownSeconds > 0}
            onClick={() => void handleSendPasswordReset()}
            className="inline-flex items-center gap-1.5 font-bold text-[#367E50] hover:underline disabled:opacity-50"
          >
            {isSendingReset ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {resetCooldownSeconds > 0
              ? `Wait ${formatRetryDuration(resetCooldownSeconds)}`
              : 'Email Reset Link'}
          </button>
        </div>
      </PlayCard>

      {/* Pip Privacy & AI Model Status */}
      <PlayCard tone="white" className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#DCD0FF] text-[#1E1539]">
            <Cpu className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#263B30]">
              Pip Privacy &amp; Local AI Controls
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#4D6357]">
              Pip never sends your data to third-party cloud AI APIs and keeps
              chat strictly in session memory (cleared automatically on logout).
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] px-3.5 py-2.5">
            <span className="font-semibold text-[#263B30]">
              Share monthly spending summary with Pip
            </span>
            <input
              type="checkbox"
              checked={pipConsent.shareMonthlySummary}
              onChange={(e) =>
                onPipConsentChange({
                  ...pipConsent,
                  shareMonthlySummary: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#367E50]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] px-3.5 py-2.5">
            <span className="font-semibold text-[#263B30]">
              Share monthly budget summary with Pip
            </span>
            <input
              type="checkbox"
              checked={pipConsent.shareBudgetSummary}
              onChange={(e) =>
                onPipConsentChange({
                  ...pipConsent,
                  shareBudgetSummary: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#367E50]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] px-3.5 py-2.5">
            <span className="font-semibold text-[#263B30]">
              Share primary savings goal with Pip
            </span>
            <input
              type="checkbox"
              checked={pipConsent.shareSelectedSavingsGoal}
              onChange={(e) =>
                onPipConsentChange({
                  ...pipConsent,
                  shareSelectedSavingsGoal: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#367E50]"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6F0E7] px-3.5 py-2.5 text-xs">
          <span className="text-[#4D6357]">
            Session history: <strong>{pipMessageCount}</strong> messages ·{' '}
            <strong>{pipSavedPlanCount}</strong> saved drafts
          </span>
          <button
            type="button"
            disabled={pipMessageCount === 0 && pipSavedPlanCount === 0}
            onClick={() => {
              onClearPipHistory()
              onNotify('Cleared Pip conversation history from memory.')
            }}
            className="inline-flex items-center gap-1 font-bold text-[#BA1A1A] hover:underline disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Pip History
          </button>
        </div>

        {/* Honest Local AI Provider Diagnostics */}
        {providerStatuses.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#EEF2EB] pt-4">
            <p className="font-display text-xs font-bold uppercase tracking-wide text-[#4D6357]">
              Local AI Runtime Compatibility
            </p>
            {providerStatuses.map((status) => (
              <div
                key={status.id}
                className="rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-[#263B30]">
                    {status.label}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      status.available
                        ? 'bg-[#B9EBC5] text-[#07381E]'
                        : 'bg-[#E7E2D9] text-[#4D6357]'
                    }`}
                  >
                    {status.available ? 'Active' : 'Unavailable'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#4D6357]">
                  {status.available
                    ? status.description
                    : status.reasonUnavailable ?? status.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </PlayCard>

      {/* Supabase Cloud Summary */}
      <PlayCard tone="white" className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#B9EBC5] text-[#07381E]">
            <Cloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#263B30]">
              Supabase Cloud Account
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#4D6357]">
              Private records synced strictly to your signed-in account with Row
              Level Security.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-[#FFF9F0] p-3.5 text-center border border-[#E3EBDF]">
          <div>
            <p className="text-[11px] text-[#4D6357]">Cloud Entries</p>
            <p className="font-display text-base font-bold tabular-nums text-[#263B30]">
              {expenses.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#4D6357]">Total Spent</p>
            <p className="font-display text-base font-bold tabular-nums text-[#263B30]">
              {formatINR(summary.totalSpent)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#4D6357]">Monthly Budget</p>
            <p className="font-display text-base font-bold tabular-nums text-[#367E50]">
              {formatINR(summary.monthlyBudget)}
            </p>
          </div>
        </div>
      </PlayCard>

      {/* Preserved Device-Local Backup & One-Time Import */}
      <PlayCard tone="white" className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFD98E]/70 text-[#402D00]">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#263B30]">
              Device-Local Backup &amp; One-Time Import
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#4D6357]">
              Pre-cloud <code className="rounded bg-[#EEF2EB] px-1 py-0.5 font-mono text-[11px]">localStorage</code>{' '}
              records are never automatically imported or deleted.
            </p>
          </div>
        </div>

        {!legacyLocalState ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#D0E8D8] bg-[#FFF9F0] p-4 text-center text-xs text-[#4D6357]">
            No pre-cloud device-local records found on this device.
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-[#FFF9F0] p-3.5 text-center border border-[#E3EBDF]">
              <div>
                <p className="text-[11px] text-[#4D6357]">Local Entries</p>
                <p className="font-display text-base font-bold tabular-nums text-[#263B30]">
                  {localExpenses.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#4D6357]">Local Total</p>
                <p className="font-display text-base font-bold tabular-nums text-[#263B30]">
                  {formatINR(localSpentTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#4D6357]">Importable</p>
                <p className="font-display text-base font-bold tabular-nums text-[#367E50]">
                  {importableLocalCount}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <PlayButton
                size="sm"
                fullWidth
                icon={<CloudUpload className="h-4 w-4" aria-hidden="true" />}
                onClick={onOpenLocalImport}
              >
                Review &amp; Import Local Data
              </PlayButton>
              <PlayButton
                size="sm"
                variant="secondary"
                onClick={() => setShowLocalPreview((prev) => !prev)}
                aria-expanded={showLocalPreview}
                icon={
                  showLocalPreview ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )
                }
              >
                Preview
              </PlayButton>
            </div>

            {showLocalPreview && (
              <div className="mt-3 max-h-52 overflow-y-auto overscroll-contain rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-3">
                {localExpenses.length === 0 ? (
                  <p className="py-2 text-center text-xs text-[#4D6357]">
                    No local expenses saved on this device.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E3EBDF] text-xs">
                    {localExpenses.map((exp) => (
                      <li
                        key={exp.id}
                        className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#263B30]">
                            {exp.category}
                          </span>
                          <p className="truncate text-[11px] text-[#4D6357]">
                            {exp.note || 'No note'} · {formatDate(exp.date)}
                          </p>
                        </div>
                        <span className="shrink-0 font-display font-bold tabular-nums text-[#263B30]">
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
      </PlayCard>

      {/* Version & Security Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3EBDF] bg-[#F6F0E7] px-4 py-3 text-xs text-[#4D6357]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#367E50]" aria-hidden="true" />
          <span>Protected by Supabase Auth &amp; Row Level Security.</span>
        </div>
        <span className="font-display font-semibold text-[#263B30]">
          PocketWise Play v1.1.0
        </span>
      </div>
    </div>
  )
}
