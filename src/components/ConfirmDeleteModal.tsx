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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#263B30]/45 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl border-[1.5px] border-[#FFB8A9] bg-[#FFF9F0] p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFDAD6] text-[#BA1A1A]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="confirm-delete-title"
              className="font-display text-base font-bold text-[#263B30]"
            >
              Delete this expense?
            </h2>
            <p className="text-xs text-[#4D6357]">
              This immediately updates your cloud totals.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-[#E3EBDF] bg-white p-3.5 text-sm">
          <div className="flex items-center justify-between font-display font-semibold text-[#263B30]">
            <span>{expense.category}</span>
            <span className="tabular-nums">{formatINR(expense.amount)}</span>
          </div>
          {expense.note && (
            <p className="mt-1 text-xs text-[#4D6357]">{expense.note}</p>
          )}
          <p className="mt-1 text-[11px] text-[#7F9688]">
            {formatDate(expense.date)}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-3 py-2 text-xs font-semibold text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="play-btn-secondary min-h-[44px] rounded-full px-5 py-2 font-display text-sm font-semibold disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="play-btn-danger inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 font-display text-sm font-semibold disabled:opacity-60"
          >
            {isDeleting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
