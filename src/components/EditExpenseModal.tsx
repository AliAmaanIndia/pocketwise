import { FormEvent, useEffect, useState } from 'react'
import { Loader2, Pencil, X } from 'lucide-react'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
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

    const parsedAmount = Number(amountInput)
    if (!amountInput.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a positive amount greater than ₹0.')
      return
    }
    if (parsedAmount > 1000000) {
      setError('Amount cannot exceed ₹10,00,000.')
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
        amount: Math.round(parsedAmount * 100) / 100,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-expense-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Pencil className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="edit-expense-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Expense
              </h2>
              <p className="text-xs text-slate-500">
                Changes save directly to your Supabase account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="edit-expense-amount"
              className="block text-sm font-semibold text-slate-700"
            >
              Amount (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-base font-bold text-slate-500">
                ₹
              </span>
              <input
                id="edit-expense-amount"
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value)
                  setError('')
                }}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-8 pr-4 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                required
              />
            </div>
          </div>

          <fieldset>
            <legend className="block text-sm font-semibold text-slate-700">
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
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      selected
                        ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.bgSoft} ${meta.text} ${meta.border}`}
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
              className="block text-sm font-semibold text-slate-700"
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
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="edit-expense-note"
              className="block text-sm font-semibold text-slate-700"
            >
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="edit-expense-note"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Canteen lunch, metro card"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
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
