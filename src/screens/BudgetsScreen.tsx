import { FormEvent, useMemo, useState } from 'react'
import { ArrowLeft, Check, Loader2, Sparkles } from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { PipCharacter, PipExpression } from '../components/pip/PipCharacter'
import { PlayCard, PlayProgressBar } from '../components/ui/PlayUI'
import { CATEGORY_META } from '../data/demoData'
import {
  calculateCategoryBreakdown,
  calculateMonthlyTotal,
  calculateRemainingBudget,
  validateMonetaryAmount,
} from '../engine/financialEngine'
import { Expense, Screen } from '../types'
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthPrefix,
} from '../utils/format'

interface BudgetsScreenProps {
  monthlyBudget: number
  hasSavedBudget: boolean
  expenses: Expense[]
  onSaveMonthlyBudget: (amount: number) => Promise<void>
  onNavigate: (screen: Screen) => void
}

export function BudgetsScreen({
  monthlyBudget,
  hasSavedBudget,
  expenses,
  onSaveMonthlyBudget,
  onNavigate,
}: BudgetsScreenProps) {
  const [budgetInput, setBudgetInput] = useState(
    hasSavedBudget ? String(monthlyBudget) : ''
  )
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const currentMonth = getCurrentMonthPrefix()
  const monthLabel = formatMonthLabel(currentMonth)
  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(currentMonth)),
    [expenses, currentMonth]
  )
  const spent = useMemo(
    () => calculateMonthlyTotal(monthExpenses),
    [monthExpenses]
  )
  const state = useMemo(
    () => calculateRemainingBudget(hasSavedBudget ? monthlyBudget : null, spent),
    [hasSavedBudget, monthlyBudget, spent]
  )
  const breakdown = useMemo(
    () =>
      calculateCategoryBreakdown(
        monthExpenses,
        hasSavedBudget ? monthlyBudget : 0
      ),
    [monthExpenses, hasSavedBudget, monthlyBudget]
  )

  const pipExpression: PipExpression =
    state.status === 'no_budget'
      ? 'curious'
      : state.status === 'exceeded'
        ? 'encouraging'
        : state.status === 'approaching'
          ? 'thinking'
          : 'happy'

  const statusHeadline =
    state.status === 'no_budget'
      ? 'Set a calm monthly spending guide'
      : state.status === 'exceeded'
        ? `Over budget by ${formatINR(state.overBudgetBy)}`
        : state.status === 'approaching'
          ? `${formatINR(state.remaining)} remaining (${state.utilizationPercent}% used)`
          : `${formatINR(state.remaining)} remaining for ${monthLabel}`

  const statusMessage =
    state.status === 'no_budget'
      ? 'Adding a monthly budget helps PocketWise calculate your remaining cushion accurately.'
      : state.status === 'exceeded'
        ? 'No stress — review your biggest category below or ask Pip to rebalance next month.'
        : state.status === 'approaching'
          ? 'You are past 80% of your monthly plan. Prioritizing essentials keeps things steady.'
          : 'You are pacing comfortably within your monthly plan.'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    const check = validateMonetaryAmount(budgetInput, {
      allowZero: false,
      max: 10_000_000,
      fieldLabel: 'Monthly budget',
    })
    if (!check.valid || check.amount === null) {
      setError(check.error ?? 'Please enter a valid monthly budget.')
      return
    }
    setError(null)
    setIsSaving(true)
    try {
      await onSaveMonthlyBudget(check.amount)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update monthly budget.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E3EBDF] bg-white px-3.5 py-2 text-xs font-semibold text-[#263B30] hover:bg-[#EEF2EB]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Home
        </button>
        <h1 className="font-display text-xl font-bold text-[#263B30]">
          Monthly Budget
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('ask-pip')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#DCD0FF] px-3.5 py-2 text-xs font-bold text-[#1E1539]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Ask Pip
        </button>
      </div>

      {/* Budget Health Hero */}
      <PlayCard
        tone={
          state.status === 'exceeded'
            ? 'peach'
            : state.status === 'approaching'
              ? 'yellow'
              : 'mint'
        }
        className="p-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-white/75 px-3 py-0.5 text-[11px] font-semibold text-[#263B30]">
              {monthLabel}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tabular-nums">
              {statusHeadline}
            </h2>
            <p className="mt-1 text-sm opacity-90">{statusMessage}</p>
          </div>
          <PipCharacter expression={pipExpression} size="sm" />
        </div>

        {hasSavedBudget && (
          <div className="mt-4 space-y-2 rounded-2xl bg-white/80 p-3.5">
            <PlayProgressBar
              percent={state.utilizationPercent}
              tone={
                state.status === 'exceeded'
                  ? 'danger'
                  : state.status === 'approaching'
                    ? 'warning'
                    : 'primary'
              }
              label="Monthly budget progress"
            />
            <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold text-[#263B30] tabular-nums">
              <span>Spent: {formatINR(state.totalSpent)}</span>
              <span>Budget: {formatINR(state.monthlyBudget)}</span>
              <span>{state.utilizationPercent.toFixed(1)}% used</span>
            </div>
          </div>
        )}
      </PlayCard>

      {/* Edit Monthly Budget Form */}
      <PlayCard tone="white" className="p-5">
        <h2 className="font-display text-base font-bold text-[#263B30]">
          {hasSavedBudget ? 'Update Monthly Budget' : 'Set Your Monthly Budget'}
        </h2>
        <p className="mt-0.5 text-xs text-[#4D6357]">
          Saves directly to your Supabase cloud budget for {monthLabel}.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-display text-base font-bold text-[#4D6357]">
                ₹
              </span>
              <input
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={budgetInput}
                onChange={(e) => {
                  setBudgetInput(e.target.value)
                  setError(null)
                }}
                placeholder="e.g., 5000"
                aria-label="Monthly budget amount in rupees"
                className="w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] py-3 pl-9 pr-4 font-display text-base font-bold tabular-nums text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="play-btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 py-3 font-display text-sm font-bold disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              )}
              {isSaving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-3.5 py-2 text-xs font-semibold text-[#BA1A1A]"
            >
              {error}
            </p>
          )}
        </form>
      </PlayCard>

      {/* Category Share Against Monthly Budget */}
      <PlayCard tone="white" className="p-5">
        <h2 className="font-display text-base font-bold text-[#263B30]">
          Category Breakdown ({monthLabel})
        </h2>
        <div className="mt-4 space-y-3.5">
          {breakdown.map((item) => {
            const meta = CATEGORY_META[item.category]
            return (
              <div key={item.category} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                    >
                      <CategoryIcon category={item.category} className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="font-display font-semibold text-[#263B30]">
                        {item.category}
                      </span>
                      <span className="ml-2 text-xs text-[#4D6357]">
                        ({item.count} {item.count === 1 ? 'entry' : 'entries'})
                      </span>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-display font-bold text-[#263B30]">
                      {formatINR(item.amount)}
                    </span>
                    {hasSavedBudget && (
                      <span className="ml-1.5 text-xs text-[#4D6357]">
                        ({item.percentOfBudget.toFixed(0)}%)
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7E2D9]">
                  <div
                    className={`h-full rounded-full ${meta.barClass}`}
                    style={{
                      width: `${Math.min(
                        100,
                        hasSavedBudget ? item.percentOfBudget : item.percentOfSpent
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </PlayCard>
    </div>
  )
}
