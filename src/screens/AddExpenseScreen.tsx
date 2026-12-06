import { FormEvent, useRef, useState } from 'react'
import { ArrowLeft, Calendar, Check, Delete, FileText, Loader2 } from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { PipCharacter } from '../components/pip/PipCharacter'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
import { validateMonetaryAmount } from '../engine/financialEngine'
import { Category } from '../types'
import { formatINR, getTodayISO } from '../utils/format'

interface AddExpenseScreenProps {
  recentCategory?: Category
  onSaveExpense: (data: {
    amount: number
    category: Category
    note: string
    date: string
  }) => Promise<void>
  onCancel: () => void
}

const QUICK_ADD_PRESETS = [50, 100, 250, 500]
const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK']

export function AddExpenseScreen({
  recentCategory = 'Food',
  onSaveExpense,
  onCancel,
}: AddExpenseScreenProps) {
  const [amountStr, setAmountStr] = useState('')
  const [category, setCategory] = useState<Category>(recentCategory)
  const [note, setNote] = useState('')
  const [date, setDate] = useState<string>(() => getTodayISO())
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const submittingRef = useRef(false)

  const parsedPreview = Number(amountStr)
  const hasAmount = amountStr.length > 0 && Number.isFinite(parsedPreview) && parsedPreview > 0

  const handleKeyPress = (key: string) => {
    setError(null)
    if (key === 'BACK') {
      setAmountStr((prev) => prev.slice(0, -1))
      return
    }
    setAmountStr((prev) => {
      if (key === '.') {
        if (prev.includes('.')) return prev
        return prev === '' ? '0.' : `${prev}.`
      }
      // Enforce max 2 decimal places
      const dotIdx = prev.indexOf('.')
      if (dotIdx !== -1 && prev.length - dotIdx > 2) {
        return prev
      }
      // Cap total digits to prevent overflow above ₹10,00,000
      if (dotIdx === -1 && prev.length >= 7) {
        return prev
      }
      if (prev === '0') {
        return key
      }
      return `${prev}${key}`
    })
  }

  const handlePresetAdd = (delta: number) => {
    setError(null)
    const current = Number(amountStr)
    const base = Number.isFinite(current) && current > 0 ? current : 0
    const next = Math.min(1_000_000, Math.round((base + delta) * 100) / 100)
    setAmountStr(String(next))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isSaving) return

    const check = validateMonetaryAmount(amountStr, {
      allowZero: false,
      max: 1_000_000,
      fieldLabel: 'Expense amount',
    })
    if (!check.valid || check.amount === null) {
      setError(check.error ?? 'Please enter a valid positive amount.')
      return
    }
    if (!date) {
      setError('Please select a valid date.')
      return
    }

    setError(null)
    submittingRef.current = true
    setIsSaving(true)
    try {
      await onSaveExpense({
        amount: check.amount,
        category,
        note: note.trim().slice(0, 80),
        date,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save expense to Supabase. Please try again.'
      )
      submittingRef.current = false
      setIsSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#263B30] border border-[#E3EBDF] hover:bg-[#EEF2EB]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>
        <h1 className="font-display text-xl font-bold text-[#263B30]">
          Quick Expense
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Vibrant Mint Amount Card with Peeking Pip */}
        <div className="play-card-mint relative overflow-hidden p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="expense-amount-direct"
                className="text-xs font-semibold uppercase tracking-wide text-[#07381E]/80"
              >
                How much did you spend?
              </label>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold text-[#07381E]">
                  ₹
                </span>
                <input
                  id="expense-amount-direct"
                  type="text"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.]/g, '')
                    const parts = raw.split('.')
                    if (parts.length > 2) return
                    if (parts[1] && parts[1].length > 2) return
                    if (parts[0].length > 7) return
                    setError(null)
                    setAmountStr(raw)
                  }}
                  placeholder="0"
                  aria-label="Expense amount in rupees"
                  className="w-full min-w-0 bg-transparent font-display text-4xl font-bold tabular-nums text-[#07381E] placeholder:text-[#07381E]/35 focus:outline-none"
                />
              </div>
              {hasAmount && (
                <p className="mt-1 text-xs font-medium text-[#07381E]/80 tabular-nums">
                  Recording {formatINR(parsedPreview)} in {category}
                </p>
              )}
            </div>
            <div className="shrink-0">
              <PipCharacter
                expression={isSaving ? 'celebrating' : hasAmount ? 'happy' : 'curious'}
                size="sm"
              />
            </div>
          </div>

          {/* Quick Add Chips */}
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_ADD_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handlePresetAdd(preset)}
                className="min-h-[34px] rounded-full bg-white/80 px-3 py-1 font-display text-xs font-semibold tabular-nums text-[#07381E] hover:bg-white"
              >
                +₹{preset}
              </button>
            ))}
            {amountStr && (
              <button
                type="button"
                onClick={() => {
                  setAmountStr('')
                  setError(null)
                }}
                className="min-h-[34px] rounded-full bg-[#07381E]/10 px-3 py-1 text-xs font-semibold text-[#07381E] hover:bg-[#07381E]/15"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* One-Tap Category Pills (Strictly aligned with Supabase CHECK constraint) */}
        <fieldset className="play-card p-4">
          <legend className="px-1 font-display text-sm font-semibold text-[#263B30]">
            Category
          </legend>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((cat) => {
              const selected = category === cat
              const meta = CATEGORY_META[cat]
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={selected}
                  className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl border-[1.5px] px-3 py-2.5 text-left transition-all ${
                    selected
                      ? 'border-[#367E50] bg-[#B9EBC5]/75 text-[#07381E] shadow-[0_3px_0_#367E50]'
                      : 'border-[#E3EBDF] bg-[#FFF9F0] text-[#263B30] hover:bg-[#F6F0E7]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                  >
                    <CategoryIcon category={cat} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block font-display text-sm font-bold leading-tight">
                      {cat}
                    </span>
                    <span className="block truncate text-[11px] opacity-75">
                      {meta.examples}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* Note & Date Row */}
        <div className="play-card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="expense-note-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#4D6357]"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Note (optional)
            </label>
            <input
              id="expense-note-input"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Cold coffee, metro recharge"
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-3.5 py-2.5 text-sm text-[#263B30] placeholder:text-[#7F9688] focus:border-[#367E50] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="expense-date-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#4D6357]"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Date
            </label>
            <input
              id="expense-date-input"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setError(null)
              }}
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-3.5 py-2.5 text-sm font-medium text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
              required
            />
          </div>
        </div>

        {/* Touch-Friendly Numeric Keypad */}
        <div
          className="grid grid-cols-3 gap-2.5"
          role="group"
          aria-label="Numeric keypad"
        >
          {KEYPAD_KEYS.map((key) => {
            const isBack = key === 'BACK'
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                aria-label={isBack ? 'Backspace' : key === '.' ? 'Decimal point' : `Digit ${key}`}
                className="play-keypad-key flex min-h-[52px] items-center justify-center rounded-2xl font-display text-xl font-bold text-[#263B30] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
              >
                {isBack ? (
                  <Delete className="h-5 w-5 text-[#4D6357]" aria-hidden="true" />
                ) : (
                  key
                )}
              </button>
            )
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-4 py-3 text-sm font-semibold text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        {/* Primary Tactile Save CTA */}
        <button
          type="submit"
          disabled={isSaving}
          className="play-btn-primary flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 font-display text-base font-bold disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
        >
          {isSaving ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
          )}
          {isSaving
            ? 'Saving to Supabase...'
            : hasAmount
              ? `Save ${formatINR(parsedPreview)} Expense`
              : 'Save Expense'}
        </button>
      </form>
    </div>
  )
}
