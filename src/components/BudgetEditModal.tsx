import { FormEvent, useEffect, useState } from 'react'
import { Loader2, SlidersHorizontal, X } from 'lucide-react'
import { validateMonetaryAmount } from '../engine/financialEngine'
import { useModalScrollLock } from '../hooks/useModalScrollLock'
import { formatINR } from '../utils/format'

interface BudgetEditModalProps {
  isOpen: boolean
  monthlyBudget: number
  savingsGoal: number
  onSave: (monthlyBudget: number, savingsGoal: number) => Promise<void>
  onClose: () => void
}

export function BudgetEditModal({
  isOpen,
  monthlyBudget,
  savingsGoal,
  onSave,
  onClose,
}: BudgetEditModalProps) {
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget))
  const [goalInput, setGoalInput] = useState(String(savingsGoal))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useModalScrollLock(isOpen)

  useEffect(() => {
    if (isOpen) {
      setBudgetInput(String(monthlyBudget))
      setGoalInput(String(savingsGoal))
      setError('')
      setIsSaving(false)
    }
  }, [isOpen, monthlyBudget, savingsGoal])

  if (!isOpen) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    const budgetCheck = validateMonetaryAmount(budgetInput, {
      allowZero: false,
      max: 10_000_000,
      fieldLabel: 'Monthly budget',
    })
    if (!budgetCheck.valid || budgetCheck.amount === null) {
      setError(budgetCheck.error ?? 'Please enter a valid monthly budget.')
      return
    }

    const goalCheck = validateMonetaryAmount(goalInput, {
      allowZero: true,
      max: 10_000_000,
      fieldLabel: 'Savings goal',
    })
    if (!goalCheck.valid || goalCheck.amount === null) {
      setError(goalCheck.error ?? 'Please enter a valid savings goal.')
      return
    }

    if (goalCheck.amount > budgetCheck.amount) {
      setError(
        `Savings goal (${formatINR(goalCheck.amount)}) cannot exceed your monthly budget (${formatINR(budgetCheck.amount)}).`
      )
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await onSave(budgetCheck.amount, goalCheck.amount)
      onClose()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save budget and savings goal.'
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
      aria-labelledby="edit-budget-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B9EBC5] text-[#07381E]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="edit-budget-title"
                className="font-display text-lg font-bold text-[#263B30]"
              >
                Edit Monthly Plan
              </h2>
              <p className="text-xs text-[#4D6357]">
                Set your monthly budget and target savings.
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
              htmlFor="monthly-budget-input"
              className="block text-sm font-semibold text-[#263B30]"
            >
              Monthly Budget (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-display text-base font-bold text-[#4D6357]">
                ₹
              </span>
              <input
                id="monthly-budget-input"
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={budgetInput}
                onChange={(e) => {
                  setBudgetInput(e.target.value)
                  setError('')
                }}
                placeholder="5000"
                className="w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white py-3 pl-9 pr-4 font-display text-base font-semibold tabular-nums text-[#263B30] focus:border-[#367E50] focus:outline-none focus:ring-2 focus:ring-[#367E50]/20"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="savings-goal-input"
              className="block text-sm font-semibold text-[#263B30]"
            >
              Monthly Savings Target (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-display text-base font-bold text-[#4D6357]">
                ₹
              </span>
              <input
                id="savings-goal-input"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={goalInput}
                onChange={(e) => {
                  setGoalInput(e.target.value)
                  setError('')
                }}
                placeholder="1000"
                className="w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-white py-3 pl-9 pr-4 font-display text-base font-semibold tabular-nums text-[#263B30] focus:border-[#367E50] focus:outline-none focus:ring-2 focus:ring-[#367E50]/20"
                required
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-3.5 py-2.5 text-sm font-medium text-[#BA1A1A]"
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
              {isSaving ? 'Saving...' : 'Save Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
