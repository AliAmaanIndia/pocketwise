import { useMemo } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { SpendingDonutChart } from '../components/SpendingDonutChart'
import { CATEGORY_META } from '../data/demoData'
import { Expense, FinancialSummary, Screen } from '../types'
import { generateSavingTips } from '../utils/calculations'
import { formatINR } from '../utils/format'

interface InsightsScreenProps {
  summary: FinancialSummary
  expenses: Expense[]
  isLoadingData?: boolean
  dataError?: string | null
  onRetryLoad?: () => void
  onNavigate: (screen: Screen) => void
}

const TIP_TONE_STYLES = {
  teal: 'border-teal-200 bg-teal-50/70 text-teal-900',
  navy: 'border-blue-200 bg-blue-50/60 text-slate-900',
  amber: 'border-amber-200 bg-amber-50/70 text-amber-950',
  rose: 'border-rose-200 bg-rose-50/70 text-rose-950',
}

const TIP_BADGE_STYLES = {
  teal: 'bg-teal-700 text-white',
  navy: 'bg-slate-900 text-white',
  amber: 'bg-amber-600 text-white',
  rose: 'bg-rose-600 text-white',
}

export function InsightsScreen({
  summary,
  expenses,
  isLoadingData = false,
  dataError = null,
  onRetryLoad,
  onNavigate,
}: InsightsScreenProps) {
  const tips = useMemo(
    () => generateSavingTips(summary, expenses),
    [summary, expenses]
  )
  const sortedBreakdown = useMemo(
    () => [...summary.categoryBreakdown].sort((a, b) => b.amount - a.amount),
    [summary.categoryBreakdown]
  )

  if (isLoadingData) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs"
      >
        <Loader2
          className="h-8 w-8 animate-spin text-teal-600"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-bold text-slate-900">
          Loading your spending insights...
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {dataError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-rose-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="font-medium">{dataError}</span>
          </div>
          {onRetryLoad && (
            <button
              type="button"
              onClick={onRetryLoad}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 sm:self-center"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mb-1 inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-teal-700 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Spending Insights
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Real-time breakdown calculated directly from your synced expenses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('add-expense')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Another Expense
        </button>
      </div>

      {/* Key Metric Cards */}
      <section
        aria-label="Spending summary metrics"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Spending</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatINR(summary.totalSpent)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Across {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Budget Used</p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              summary.isOverBudget
                ? 'text-rose-600'
                : summary.budgetUsedPercent >= 75
                  ? 'text-amber-600'
                  : 'text-teal-700'
            }`}
          >
            {summary.budgetUsedPercent.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Of {formatINR(summary.monthlyBudget)} monthly budget
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Remaining Balance
          </p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              summary.isOverBudget ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatINR(summary.remainingBalance)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Savings goal: {formatINR(summary.savingsGoal)}
          </p>
        </div>
      </section>

      {/* Chart + Category Breakdown Card */}
      <section
        aria-labelledby="category-breakdown-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-teal-600" aria-hidden="true" />
          <h2
            id="category-breakdown-heading"
            className="text-base font-bold text-slate-900"
          >
            Category Breakdown
          </h2>
        </div>

        <div className="mt-6 grid items-center gap-8 md:grid-cols-2">
          {/* Donut Chart */}
          <SpendingDonutChart
            breakdown={summary.categoryBreakdown}
            totalSpent={summary.totalSpent}
          />

          {/* Detailed Category Bars */}
          <div className="space-y-4">
            {sortedBreakdown.map((item) => {
              const meta = CATEGORY_META[item.category]
              return (
                <div key={item.category}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                      >
                        <CategoryIcon category={item.category} className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-semibold text-slate-800">
                        {item.category}
                      </span>
                      <span className="text-xs text-slate-400">
                        ({item.count})
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-900">
                        {formatINR(item.amount)}
                      </span>
                      <span className="ml-1.5 text-xs font-medium text-slate-500">
                        {item.percentOfSpent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${Math.min(100, item.percentOfSpent)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Calculation-Driven Saving Tips */}
      <section
        aria-labelledby="saving-tips-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-teal-600" aria-hidden="true" />
            <h2
              id="saving-tips-heading"
              className="text-base font-bold text-slate-900"
            >
              Smart Saving Tips
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            <Calculator className="h-3 w-3" aria-hidden="true" />
            Based on real spending math
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {tips.map((tip) => (
            <article
              key={tip.id}
              className={`rounded-2xl border p-4 ${TIP_TONE_STYLES[tip.tone]}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold leading-snug">{tip.title}</h3>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${TIP_BADGE_STYLES[tip.tone]}`}
                >
                  {tip.metricLabel}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed opacity-90">
                {tip.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Navigation Actions */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return to Dashboard
        </button>
        <button
          type="button"
          onClick={() => onNavigate('add-expense')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Another Expense
        </button>
      </div>
    </div>
  )
}
