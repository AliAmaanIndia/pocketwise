import { FormEvent, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  IndianRupee,
  Loader2,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
import { Category } from '../types'
import { getTodayISO } from '../utils/format'

interface AddExpenseScreenProps {
  onSaveExpense: (data: {
    amount: number
    category: Category
    note: string
    date: string
  }) => Promise<void>
  onCancel: () => void
}

const QUICK_AMOUNTS = [50, 100, 250, 500]

export function AddExpenseScreen({
  onSaveExpense,
  onCancel,
}: AddExpenseScreenProps) {
  const [amountInput, setAmountInput] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(getTodayISO())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const [errors, setErrors] = useState<{
    amount?: string
    category?: string
    date?: string
  }>({})

  const handleQuickAdd = (value: number) => {
    const current = Number(amountInput)
    const next = !Number.isNaN(current) && current > 0 ? current + value : value
    setAmountInput(String(next))
    setErrors((prev) => ({ ...prev, amount: undefined }))
    setSubmitError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isSubmitting) return

    setSubmitError(null)
    const nextErrors: { amount?: string; category?: string; date?: string } = {}
    const parsedAmount = Number(amountInput)

    if (!amountInput.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Please enter a positive amount greater than ₹0.'
    } else if (parsedAmount > 1000000) {
      nextErrors.amount = 'Amount seems too large. Please double-check.'
    }

    if (!category) {
      nextErrors.category = 'Please choose a spending category.'
    }

    if (!date) {
      nextErrors.date = 'Please select a date.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)

    try {
      await onSaveExpense({
        amount: Math.round(parsedAmount * 100) / 100,
        category: category as Category,
        note: note.trim(),
        date,
      })
    } catch (err) {
      submittingRef.current = false
      setIsSubmitting(false)
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not save expense right now. Please try again.'
      )
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Dashboard
        </button>
      </div>

      {/* Main Form Card */}
      <section
        aria-labelledby="add-expense-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-7"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-xs">
            <IndianRupee className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1
              id="add-expense-heading"
              className="text-xl font-extrabold text-slate-900"
            >
              Add New Expense
            </h1>
            <p className="text-xs text-slate-500">
              Log a cash or UPI purchase securely to your PocketWise account.
            </p>
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          {/* Amount Field */}
          <div>
            <label
              htmlFor="expense-amount"
              className="block text-sm font-semibold text-slate-800"
            >
              Amount (INR) <span className="text-rose-600">*</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-xl font-bold text-slate-500">
                ₹
              </span>
              <input
                id="expense-amount"
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value)
                  setErrors((prev) => ({ ...prev, amount: undefined }))
                  setSubmitError(null)
                }}
                placeholder="0"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'amount-error' : undefined}
                className={`w-full rounded-2xl border bg-slate-50/50 py-3.5 pl-10 pr-4 text-2xl font-extrabold text-slate-900 placeholder:text-slate-300 focus:bg-white focus:outline-none focus:ring-2 ${
                  errors.amount
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/20'
                }`}
                required
              />
            </div>

            {/* Quick-add student chips */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Quick add:
              </span>
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAdd(val)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  +₹{val}
                </button>
              ))}
            </div>

            {errors.amount && (
              <p
                id="amount-error"
                role="alert"
                className="mt-2 text-xs font-semibold text-rose-600"
              >
                {errors.amount}
              </p>
            )}
          </div>

          {/* Category Selector */}
          <fieldset>
            <legend className="block text-sm font-semibold text-slate-800">
              Category <span className="text-rose-600">*</span>
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {CATEGORIES.map((cat) => {
                const selected = category === cat
                const meta = CATEGORY_META[cat]
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat)
                      setErrors((prev) => ({ ...prev, category: undefined }))
                      setSubmitError(null)
                    }}
                    aria-pressed={selected}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                    >
                      <CategoryIcon category={cat} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900">
                        {cat}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500">
                        {meta.examples}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
            {errors.category && (
              <p
                role="alert"
                className="mt-2 text-xs font-semibold text-rose-600"
              >
                {errors.category}
              </p>
            )}
          </fieldset>

          {/* Date Field */}
          <div>
            <label
              htmlFor="expense-date"
              className="block text-sm font-semibold text-slate-800"
            >
              Date <span className="text-rose-600">*</span>
            </label>
            <input
              id="expense-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setErrors((prev) => ({ ...prev, date: undefined }))
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              required
            />
            {errors.date && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                {errors.date}
              </p>
            )}
          </div>

          {/* Optional Note */}
          <div>
            <label
              htmlFor="expense-note"
              className="block text-sm font-semibold text-slate-800"
            >
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="expense-note"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Canteen dosa, auto to coaching, notebook"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="w-full rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:w-auto"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              {isSubmitting ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
