import { FormEvent, useEffect, useState } from 'react'
import { Loader2, SlidersHorizontal, X } from 'lucide-react'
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

    const parsedBudget = Number(budgetInput)
    const parsedGoal = Number(goalInput)

    if (!budgetInput.trim() || Number.isNaN(parsedBudget) || parsedBudget <= 0) {
      setError('Please enter a valid monthly budget greater than ₹0.')
      return
    }
    if (parsedBudget > 10000000) {
      setError('Monthly budget cannot exceed ₹1,00,00,000.')
      return
    }
    if (!goalInput.trim() || Number.isNaN(parsedGoal) || parsedGoal < 0) {
      setError('Please enter a savings goal of ₹0 or more.')
      return
    }
    if (parsedGoal > parsedBudget) {
      setError(
        `Savings goal (${formatINR(parsedGoal)}) cannot exceed your monthly budget (${formatINR(parsedBudget)}).`
      )
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await onSave(
        Math.round(parsedBudget * 100) / 100,
        Math.round(parsedGoal * 100) / 100
      )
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-budget-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="edit-budget-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Budget &amp; Savings Goal
              </h2>
              <p className="text-xs text-slate-500">
                Set your monthly pocket money and target savings.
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
              htmlFor="monthly-budget-input"
              className="block text-sm font-semibold text-slate-700"
            >
              Monthly Budget (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-base font-bold text-slate-500">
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-8 pr-4 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="savings-goal-input"
              className="block text-sm font-semibold text-slate-700"
            >
              Monthly Savings Goal (₹)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-base font-bold text-slate-500">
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-8 pr-4 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                required
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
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
