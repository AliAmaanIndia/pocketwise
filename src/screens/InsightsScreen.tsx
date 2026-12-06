import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { SpendingDonutChart } from '../components/SpendingDonutChart'
import {
  PlayButton,
  PlayCard,
  PlayEmptyState,
  PlaySkeleton,
} from '../components/ui/PlayUI'
import { CATEGORY_META } from '../data/demoData'
import { compareExpensePeriods } from '../engine/financialEngine'
import { Expense, FinancialSummary, Screen } from '../types'
import { calculateSummary, generateSavingTips } from '../utils/calculations'
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthPrefix,
  getPreviousMonthPrefix,
} from '../utils/format'

interface InsightsScreenProps {
  summary: FinancialSummary
  expenses: Expense[]
  hasSavedBudget: boolean
  isLoadingData: boolean
  dataError: string | null
  onRetryLoad: () => void
  onNavigate: (screen: Screen) => void
}

export function InsightsScreen({
  summary,
  expenses,
  hasSavedBudget,
  isLoadingData,
  dataError,
  onRetryLoad,
  onNavigate,
}: InsightsScreenProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthPrefix()
  )

  const availableMonths = useMemo(() => {
    const months = new Set<string>([getCurrentMonthPrefix()])
    for (const exp of expenses) {
      if (exp.date && exp.date.length >= 7) {
        months.add(exp.date.slice(0, 7))
      }
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a))
  }, [expenses])

  const periodExpenses = useMemo(
    () =>
      selectedMonth === 'all'
        ? expenses
        : expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  )

  const periodSummary = useMemo(
    () =>
      calculateSummary(
        periodExpenses,
        hasSavedBudget ? summary.monthlyBudget : 0,
        summary.savingsGoal
      ),
    [periodExpenses, hasSavedBudget, summary.monthlyBudget, summary.savingsGoal]
  )

  const prevMonthPrefix = useMemo(
    () => (selectedMonth === 'all' ? null : getPreviousMonthPrefix(selectedMonth)),
    [selectedMonth]
  )

  const comparison = useMemo(() => {
    if (!prevMonthPrefix) return null
    const prevExpenses = expenses.filter((e) => e.date.startsWith(prevMonthPrefix))
    return compareExpensePeriods(periodExpenses, prevExpenses)
  }, [expenses, periodExpenses, prevMonthPrefix])

  const tips = useMemo(
    () => generateSavingTips(periodSummary, periodExpenses),
    [periodSummary, periodExpenses]
  )

  if (isLoadingData) {
    return (
      <div className="space-y-4">
        <PlaySkeleton className="h-24 w-full" />
        <PlaySkeleton className="h-64 w-full" />
        <PlaySkeleton className="h-44 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E3EBDF] bg-white px-3.5 py-2 text-xs font-semibold text-[#263B30] hover:bg-[#EEF2EB]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Home
        </button>

        <h1 className="font-display text-xl font-bold text-[#263B30]">
          Spending Analytics
        </h1>

        <div className="flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-[#4D6357]" aria-hidden="true" />
          <label htmlFor="insights-month-select" className="sr-only">
            Select analytics month
          </label>
          <select
            id="insights-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[40px] rounded-full border-[1.5px] border-[#D0E8D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#263B30] focus:border-[#367E50] focus:outline-none"
          >
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {formatMonthLabel(month)}
              </option>
            ))}
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      {dataError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-3xl border border-[#FFB8A9] bg-[#FFF0EE] px-4 py-3 text-sm text-[#BA1A1A]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {dataError}
          </span>
          <PlayButton
            size="sm"
            variant="secondary"
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onRetryLoad}
          >
            Retry
          </PlayButton>
        </div>
      )}

      {/* Top Metrics & Month-over-Month Trend */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <PlayCard tone="cream" className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4D6357]">
            {selectedMonth === 'all' ? 'All-Time Spend' : formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#263B30]">
            {formatINR(periodSummary.totalSpent)}
          </p>
          <p className="mt-1 text-xs text-[#4D6357]">
            {periodExpenses.length}{' '}
            {periodExpenses.length === 1 ? 'transaction' : 'transactions'}
          </p>
        </PlayCard>

        <PlayCard tone="mint" className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#07381E]/80">
            Budget Utilization
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#07381E]">
            {hasSavedBudget
              ? `${periodSummary.budgetUsedPercent.toFixed(0)}%`
              : 'Not set'}
          </p>
          <p className="mt-1 text-xs text-[#07381E]/80 tabular-nums">
            {hasSavedBudget
              ? `Monthly plan: ${formatINR(periodSummary.monthlyBudget)}`
              : 'Set a budget in Budgets'}
          </p>
        </PlayCard>

        <PlayCard tone="lavender" className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1E1539]/80">
            vs Previous Month
          </p>
          {comparison && prevMonthPrefix ? (
            <>
              <div className="mt-1 flex items-center gap-1.5 font-display text-2xl font-bold tabular-nums text-[#1E1539]">
                {comparison.direction === 'up' && (
                  <ArrowUpRight className="h-5 w-5 text-[#BA1A1A]" aria-hidden="true" />
                )}
                {comparison.direction === 'down' && (
                  <ArrowDownRight className="h-5 w-5 text-[#367E50]" aria-hidden="true" />
                )}
                {(comparison.direction === 'flat' ||
                  comparison.direction === 'no_baseline') && (
                  <Minus className="h-5 w-5 text-[#4D6357]" aria-hidden="true" />
                )}
                <span>
                  {comparison.percentChange !== null
                    ? `${comparison.percentChange > 0 ? '+' : ''}${comparison.percentChange}%`
                    : comparison.currentTotal > 0
                      ? 'New'
                      : '0%'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#1E1539]/80 tabular-nums">
                {formatMonthLabel(prevMonthPrefix)}: {formatINR(comparison.previousTotal)}
              </p>
            </>
          ) : (
            <p className="mt-1 font-display text-lg font-bold text-[#1E1539]">
              All-time view
            </p>
          )}
        </PlayCard>
      </div>

      {periodExpenses.length === 0 ? (
        <PlayEmptyState
          expression="curious"
          title="Nothing to chart for this period yet"
          description="Add expenses or choose another month above to inspect your category breakdown and spending pace."
          action={
            <PlayButton
              icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
              onClick={() => onNavigate('add-expense')}
            >
              Add Expense
            </PlayButton>
          }
        />
      ) : (
        <>
          {/* Donut + Category Bars */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <PlayCard tone="white" className="flex flex-col items-center justify-center p-5">
              <h2 className="mb-3 self-start font-display text-base font-bold text-[#263B30]">
                Category Distribution
              </h2>
              <SpendingDonutChart
                breakdown={periodSummary.categoryBreakdown}
                totalSpent={periodSummary.totalSpent}
              />
            </PlayCard>

            <PlayCard tone="white" className="p-5">
              <h2 className="font-display text-base font-bold text-[#263B30]">
                Category Totals
              </h2>
              <div className="mt-4 space-y-4">
                {periodSummary.categoryBreakdown.map((item) => {
                  const meta = CATEGORY_META[item.category]
                  return (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                          >
                            <CategoryIcon
                              category={item.category}
                              className="h-4 w-4"
                            />
                          </span>
                          <div>
                            <span className="font-display font-semibold text-[#263B30]">
                              {item.category}
                            </span>
                            <span className="ml-1.5 text-xs text-[#4D6357]">
                              · {item.count}
                            </span>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="font-display font-bold text-[#263B30]">
                            {formatINR(item.amount)}
                          </span>
                          <span className="ml-1.5 text-xs text-[#4D6357]">
                            ({item.percentOfSpent.toFixed(0)}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7E2D9]">
                        <div
                          className={`h-full rounded-full ${meta.barClass}`}
                          style={{ width: `${Math.min(100, item.percentOfSpent)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </PlayCard>
          </div>

          {/* Personalized Real-Data Insights */}
          <PlayCard tone="white" className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#263B30]">
                Calm Insights From Your Data
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('ask-pip')}
                className="inline-flex items-center gap-1 rounded-full bg-[#DCD0FF] px-3 py-1 text-xs font-bold text-[#1E1539]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Talk to Pip
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {tips.map((tip) => (
                <div
                  key={tip.id}
                  className="rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-4"
                >
                  <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#367E50] border border-[#D0E8D8]">
                    {tip.metricLabel}
                  </span>
                  <h3 className="mt-2 font-display text-sm font-bold text-[#263B30]">
                    {tip.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D6357]">
                    {tip.description}
                  </p>
                </div>
              ))}
            </div>
          </PlayCard>
        </>
      )}
    </div>
  )
}
