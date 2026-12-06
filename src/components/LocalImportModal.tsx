import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useModalScrollLock } from '../hooks/useModalScrollLock'
import { Expense, PocketWiseState } from '../types'
import { formatDate, formatINR } from '../utils/format'

interface LocalImportModalProps {
  isOpen: boolean
  localState: PocketWiseState | null
  existingLegacyIds: Set<string>
  accountDisplayName: string
  accountEmail: string
  onConfirmImport: (options: {
    selectedExpenses: Expense[]
    importBudgetAndGoal: boolean
  }) => Promise<void>
  onClose: () => void
}

export function LocalImportModal({
  isOpen,
  localState,
  existingLegacyIds,
  accountDisplayName,
  accountEmail,
  onConfirmImport,
  onClose,
}: LocalImportModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [importBudgetAndGoal, setImportBudgetAndGoal] = useState(false)
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useModalScrollLock(Boolean(isOpen && localState))

  const localExpenses = useMemo(
    () => localState?.expenses ?? [],
    [localState]
  )

  const importableExpenses = useMemo(
    () => localExpenses.filter((e) => !existingLegacyIds.has(e.id)),
    [localExpenses, existingLegacyIds]
  )

  useEffect(() => {
    if (isOpen && localState) {
      // Pre-select non-demo importable records by default; let user opt into demo rows if desired
      const initialIds = new Set<string>()
      const nonDemo = localState.expenses.filter(
        (e) => !e.isDemo && !existingLegacyIds.has(e.id)
      )
      const defaults =
        nonDemo.length > 0
          ? nonDemo
          : localState.expenses.filter((e) => !existingLegacyIds.has(e.id))
      for (const item of defaults) {
        initialIds.add(item.id)
      }
      setSelectedIds(initialIds)
      setImportBudgetAndGoal(false)
      setOwnershipConfirmed(false)
      setError(null)
      setIsImporting(false)
    }
  }, [isOpen, localState, existingLegacyIds])

  if (!isOpen || !localState) return null

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const selectedExpenses = importableExpenses.filter((e) =>
    selectedIds.has(e.id)
  )
  const selectedTotal = selectedExpenses.reduce((sum, e) => sum + e.amount, 0)
  const canSubmit =
    ownershipConfirmed &&
    !isImporting &&
    (selectedExpenses.length > 0 || importBudgetAndGoal)

  const handleConfirm = async () => {
    if (!canSubmit) return
    setError(null)
    setIsImporting(true)
    try {
      await onConfirmImport({
        selectedExpenses,
        importBudgetAndGoal,
      })
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to import local records.'
      )
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#263B30]/45 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-import-title"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-3xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CloudUpload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="local-import-title"
                className="text-lg font-extrabold text-slate-900"
              >
                One-Time Local Data Import
              </h2>
              <p className="text-xs text-slate-500">
                Review device-local records before copying them to your cloud account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            aria-label="Close import dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="mt-4 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
          {/* Account Ownership Warning */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">
                  Importing into: {accountDisplayName} ({accountEmail})
                </p>
                <p className="mt-0.5 leading-relaxed">
                  Only import if these browser-local entries belong to you. Your
                  original <code className="rounded bg-white/80 px-1 font-mono text-[11px]">localStorage</code>{' '}
                  backup will <strong>not</strong> be deleted, and previously
                  imported rows are automatically skipped to prevent duplicates.
                </p>
              </div>
            </div>
          </div>

          {/* Budget & Savings Goal Optional Import */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <input
              type="checkbox"
              checked={importBudgetAndGoal}
              onChange={(e) => setImportBudgetAndGoal(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <div>
              <span className="font-bold text-slate-900">
                Also import monthly budget &amp; savings goal
              </span>
              <p className="mt-0.5 text-slate-600">
                Monthly Budget: <strong>{formatINR(localState.monthlyBudget)}</strong>{' '}
                · Savings Goal: <strong>{formatINR(localState.savingsGoal)}</strong>
              </p>
            </div>
          </label>

          {/* Expense Record Preview */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">
                Local Expenses Preview ({localExpenses.length})
              </span>
              <span className="font-semibold text-teal-700">
                {selectedExpenses.length} selected ({formatINR(selectedTotal)})
              </span>
            </div>

            {localExpenses.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No local expense entries found on this browser.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-white">
                {localExpenses.map((exp) => {
                  const alreadyImported = existingLegacyIds.has(exp.id)
                  const checked = selectedIds.has(exp.id)
                  return (
                    <li
                      key={exp.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                        alreadyImported ? 'bg-slate-50/90 opacity-70' : ''
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          disabled={alreadyImported}
                          checked={!alreadyImported && checked}
                          onChange={() => toggleItem(exp.id)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 disabled:cursor-not-allowed"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">
                              {exp.category}
                            </span>
                            {exp.isDemo && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                Demo
                              </span>
                            )}
                            {alreadyImported && (
                              <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                                <CheckCircle2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Already imported
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-slate-500">
                            {exp.note || 'No note'} · {formatDate(exp.date)}
                          </p>
                        </div>
                      </label>
                      <span className="shrink-0 font-bold text-slate-900">
                        {formatINR(exp.amount)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Mandatory Explicit Consent Checkbox */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-slate-800">
            <input
              type="checkbox"
              checked={ownershipConfirmed}
              onChange={(e) => setOwnershipConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span className="font-medium leading-relaxed">
              I confirm these selected local records belong to{' '}
              <strong>{accountEmail}</strong> and I want to copy them into my
              Supabase cloud account.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="play-btn-secondary min-h-[44px] rounded-full px-5 py-2.5 font-display text-sm font-semibold disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canSubmit}
            className="play-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isImporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
            )}
            {isImporting ? 'Importing...' : 'Confirm & Import'}
          </button>
        </div>
      </div>
    </div>
  )
}
