import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useModalScrollLock } from '../hooks/useModalScrollLock'
import { Expense } from '../types'
import { formatDate, formatINR } from '../utils/format'

interface ConfirmDeleteModalProps {
  expense: Expense | null
  onConfirm: (id: string) => Promise<void>
  onCancel: () => void
}

export function ConfirmDeleteModal({
  expense,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useModalScrollLock(Boolean(expense))

  useEffect(() => {
    if (expense) {
      setIsDeleting(false)
      setError(null)
    }
  }, [expense])

  if (!expense) return null

  const handleConfirm = async () => {
    if (isDeleting) return
    setError(null)
    setIsDeleting(true)
    try {
      await onConfirm(expense.id)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete expense.'
      )
      setIsDeleting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="confirm-delete-title"
              className="text-base font-bold text-slate-900"
            >
              Delete this expense?
            </h2>
            <p className="text-xs text-slate-500">
              This will immediately update your cloud balance.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <div className="flex items-center justify-between font-semibold text-slate-900">
            <span>{expense.category}</span>
            <span>{formatINR(expense.amount)}</span>
          </div>
          {expense.note && (
            <p className="mt-1 text-xs text-slate-600">{expense.note}</p>
          )}
          <p className="mt-1 text-[11px] text-slate-400">
            {formatDate(expense.date)}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            {isDeleting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {isDeleting ? 'Deleting...' : 'Delete Expense'}
          </button>
        </div>
      </div>
    </div>
  )
}
