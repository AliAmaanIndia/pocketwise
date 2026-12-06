import { FormEvent, useEffect, useState } from 'react'
import { Loader2, Pencil, X } from 'lucide-react'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
import { validateMonetaryAmount } from '../engine/financialEngine'
import { useModalScrollLock } from '../hooks/useModalScrollLock'
import { Category, Expense } from '../types'
import { CategoryIcon } from './CategoryIcon'

interface EditExpenseModalProps {
  expense: Expense | null
  onSave: (
    expenseId: string,
    data: {
      amount: number
      category: Category
      note: string
      date: string
    }
  ) => Promise<void>
  onClose: () => void
}

export function EditExpenseModal({
  expense,
  onSave,
  onClose,
}: EditExpenseModalProps) {
  const [amountInput, setAmountInput] = useState('')
  const [category, setCategory] = useState<Category>('Food')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useModalScrollLock(Boolean(expense))

  useEffect(() => {
    if (expense) {
      setAmountInput(String(expense.amount))
      setCategory(expense.category)
      setDate(expense.date)
      setNote(expense.note)
      setError('')
      setIsSaving(false)
    }
  }, [expense])

  if (!expense) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    const amountCheck = validateMonetaryAmount(amountInput, {
      allowZero: false,
      max: 1_000_000,
      fieldLabel: 'Amount',
    })
    if (!amountCheck.valid || amountCheck.amount === null) {
      setError(amountCheck.error ?? 'Please enter a valid positive amount.')
      return
    }
    if (!date) {
      setError('Please select a date.')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await onSave(expense.id, {
        amount: amountCheck.amount,
        category,
        note: note.trim(),
        date,
      })
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update expense.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#263B30]/45 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-expense-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DCD0FF] text-[#1E1539]">
              <Pencil className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="edit-expense-title"
                className="font-display text-lg font-bold text-[#263B30]"
              >
                Edit Expense
              </h2>
              <p className="text-xs text-[#4D6357]">
                Saves directly to your Supabase account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4D6357] hover:bg-[#EEF2EB] disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="edit-expense-amount"
              className="block text-sm font-semibold text-[#263B30]"
            >
              Amount (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-display text-base font-bold text-[#4D6357]">
                ₹
              </span>
              <input
                id="edit-expense-amount"
                type="number"
                min="0.01"
                step="any"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value)
                  setError('')
                }}
                className="w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white py-3 pl-9 pr-4 font-display text-base font-semibold tabular-nums text-[#263B30] focus:border-[#367E50] focus:outline-none focus:ring-2 focus:ring-[#367E50]/20"
                required
              />
            </div>
          </div>

          <fieldset>
            <legend className="block text-sm font-semibold text-[#263B30]">
              Category
            </legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {CATEGORIES.map((cat) => {
                const selected = category === cat
                const meta = CATEGORY_META[cat]
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={selected}
                    className={`flex min-h-[44px] items-center gap-2 rounded-2xl border-[1.5px] px-3 py-2 text-left text-xs font-bold transition ${
                      selected
                        ? 'border-[#367E50] bg-[#B9EBC5]/70 text-[#07381E]'
                        : 'border-[#E3EBDF] bg-white text-[#263B30] hover:bg-[#F6F0E7]'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                    >
                      <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                    </span>
                    <span>{cat}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="edit-expense-date"
              className="block text-sm font-semibold text-[#263B30]"
            >
              Date
            </label>
            <input
              id="edit-expense-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setError('')
              }}
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white px-4 py-3 text-sm font-medium text-[#263B30] focus:border-[#367E50] focus:outline-none focus:ring-2 focus:ring-[#367E50]/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="edit-expense-note"
              className="block text-sm font-semibold text-[#263B30]"
            >
              Note <span className="font-normal text-[#7F9688]">(optional)</span>
            </label>
            <input
              id="edit-expense-note"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Canteen lunch, metro card"
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white px-4 py-3 text-sm text-[#263B30] focus:border-[#367E50] focus:outline-none focus:ring-2 focus:ring-[#367E50]/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-3.5 py-2.5 text-xs font-semibold text-[#BA1A1A]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="play-btn-secondary min-h-[44px] rounded-full px-5 py-2.5 font-display text-sm font-semibold disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="play-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-semibold disabled:opacity-60"
            >
              {isSaving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
