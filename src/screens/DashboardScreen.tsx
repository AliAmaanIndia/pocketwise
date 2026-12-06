import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  CloudUpload,
  Loader2,
  Pencil,
  PieChart,
  PiggyBank,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
import { Category, Expense, FinancialSummary, Screen } from '../types'
import { formatDate, formatINR } from '../utils/format'

interface DashboardScreenProps {
  summary: FinancialSummary
  expenses: Expense[]
  hasSavedBudget: boolean
  isLoadingData: boolean
  dataError: string | null
  showImportBanner: boolean
  importableLocalCount: number
  onRetryLoad: () => void
  onNavigate: (screen: Screen) => void
  onOpenBudgetEdit: () => void
  onRequestEdit: (expense: Expense) => void
  onRequestDelete: (expense: Expense) => void
  onOpenLocalImport: () => void
  onDismissImportBanner: () => void
}

export function DashboardScreen({
  summary,
  expenses,
  hasSavedBudget,
  isLoadingData,
  dataError,
  showImportBanner,
  importableLocalCount,
  onRetryLoad,
  onNavigate,
  onOpenBudgetEdit,
  onRequestEdit,
  onRequestDelete,
  onOpenLocalImport,
  onDismissImportBanner,
}: DashboardScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All')

  const filteredExpenses = useMemo(
    () =>
      selectedCategory === 'All'
        ? expenses
        : expenses.filter((e) => e.category === selectedCategory),
    [expenses, selectedCategory]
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
          Loading your PocketWise account...
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Syncing your expenses, monthly budget, and savings goal from Supabase.
        </p>
      </div>
    )
  }

  const clampedBudgetPct = Math.min(100, Math.max(0, summary.budgetUsedPercent))

  const budgetBarColor = summary.isOverBudget
    ? 'bg-rose-500'
    : summary.budgetUsedPercent >= 75
      ? 'bg-amber-500'
      : 'bg-teal-500'

  const savingsCoveragePct =
    summary.savingsGoal > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (Math.max(0, summary.remainingBalance) / summary.savingsGoal) * 100
          )
        )
      : 100

  return (
    <div className="space-y-6">
      {/* Database Load Error Banner */}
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
          <button
            type="button"
            onClick={onRetryLoad}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Optional One-Time Local Data Import Prompt (Never Automatic) */}
      {showImportBanner && importableLocalCount > 0 && (
        <div
          role="region"
          aria-label="Optional local data import"
          className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <CloudUpload
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              aria-hidden="true"
            />
            <div className="text-xs sm:text-sm">
              <span className="mr-2 inline-flex items-center rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                Optional Import
              </span>
              <span className="text-slate-700">
                Found <strong>{importableLocalCount}</strong> device-local{' '}
                {importableLocalCount === 1 ? 'record' : 'records'} on this
                browser. Review before copying to your cloud account.
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={onOpenLocalImport}
              className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Review &amp; Import
            </button>
            <button
              type="button"
              onClick={onDismissImportBanner}
              className="rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              Not Now
            </button>
          </div>
        </div>
      )}

      {/* Hero Navy-Teal Balance Card */}
      <section
        aria-label="Monthly budget overview"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#152c4e] to-teal-800 p-6 text-white shadow-lg sm:p-7"
      >
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.22)_0%,rgba(45,212,191,0)_70%)]"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
              Remaining Balance
            </p>
            <p
              className={`mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl ${
                summary.isOverBudget ? 'text-rose-300' : 'text-white'
              }`}
            >
              {formatINR(summary.remainingBalance)}
            </p>
            <p className="mt-1.5 text-xs text-slate-200/90 sm:text-sm">
              {summary.isOverBudget
                ? `You are ${formatINR(Math.abs(summary.remainingBalance))} over your monthly budget.`
                : `${summary.budgetUsedPercent.toFixed(0)}% of your ${formatINR(summary.monthlyBudget)} monthly budget used.`}
            </p>
            {!hasSavedBudget && (
              <p className="mt-1 text-[11px] text-teal-200/90">
                Showing starter budget ({formatINR(summary.monthlyBudget)}) — click Edit Budget to save yours.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('add-expense')}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition hover:bg-teal-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              Add Expense
            </button>
            <button
              type="button"
              onClick={onOpenBudgetEdit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/12 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit Budget
            </button>
          </div>
        </div>

        {/* 3 Key Metrics Row */}
        <div className="relative mt-6 grid grid-cols-3 gap-2.5 border-t border-white/15 pt-5 sm:gap-4">
          <div className="rounded-2xl bg-white/12 p-3">
            <p className="text-[11px] font-medium text-slate-200">
              Monthly Budget
            </p>
            <p className="mt-0.5 text-base font-bold text-white sm:text-lg">
              {formatINR(summary.monthlyBudget)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/12 p-3">
            <p className="text-[11px] font-medium text-slate-200">
              Total Spent
            </p>
            <p className="mt-0.5 text-base font-bold text-white sm:text-lg">
              {formatINR(summary.totalSpent)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/12 p-3">
            <p className="text-[11px] font-medium text-slate-200">
              Savings Goal
            </p>
            <p className="mt-0.5 text-base font-bold text-teal-300 sm:text-lg">
              {formatINR(summary.savingsGoal)}
            </p>
          </div>
        </div>
      </section>

      {/* Progress Bars Grid */}
      <section
        aria-label="Budget and savings progress"
        className="grid gap-4 sm:grid-cols-2"
      >
        {/* Budget Used Progress */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Monthly Budget Used
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                summary.isOverBudget
                  ? 'bg-rose-100 text-rose-700'
                  : summary.budgetUsedPercent >= 75
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-teal-50 text-teal-800'
              }`}
            >
              {summary.budgetUsedPercent.toFixed(1)}%
            </span>
          </div>

          <div
            className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Monthly budget used percentage"
            aria-valuenow={Math.round(clampedBudgetPct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${budgetBarColor}`}
              style={{ width: `${clampedBudgetPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
            <span>Spent: {formatINR(summary.totalSpent)}</span>
            <span>Budget: {formatINR(summary.monthlyBudget)}</span>
          </div>
        </div>

        {/* Savings Goal Progress */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <PiggyBank className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">
                Savings Goal Status
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                summary.isSavingsGoalAtRisk
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-teal-50 text-teal-800'
              }`}
            >
              {summary.isSavingsGoalAtRisk ? 'At Risk' : 'On Track'}
            </span>
          </div>

          <div
            className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Savings goal coverage"
            aria-valuenow={Math.round(savingsCoveragePct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                summary.isSavingsGoalAtRisk ? 'bg-amber-500' : 'bg-slate-900'
              }`}
              style={{ width: `${savingsCoveragePct}%` }}
            />
          </div>

          <p className="mt-2.5 text-xs text-slate-600">
            {summary.savingsGoal === 0
              ? 'No savings goal set. Click Edit Budget to add one.'
              : summary.isSavingsGoalAtRisk
                ? `Remaining balance is ${formatINR(summary.savingsGoal - Math.max(0, summary.remainingBalance))} short of your ${formatINR(summary.savingsGoal)} goal.`
                : `Goal of ${formatINR(summary.savingsGoal)} is protected. Safe to spend: ${formatINR(summary.spendableBeforeGoal)}.`}
          </p>
        </div>
      </section>

      {/* Quick Link to Spending Insights */}
      <section aria-label="Spending insights shortcut">
        <button
          type="button"
          onClick={() => onNavigate('insights')}
          className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-300 hover:bg-teal-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-teal-300">
              <PieChart className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                View Spending Insights &amp; Saving Tips
              </p>
              <p className="text-xs text-slate-600">
                See category breakdown charts and math-based tips from your real expenses.
              </p>
            </div>
          </div>
          <ArrowRight
            className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700"
            aria-hidden="true"
          />
        </button>
      </section>

      {/* Expense History Section */}
      <section
        aria-labelledby="expense-history-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="expense-history-heading"
              className="text-base font-bold text-slate-900"
            >
              Expense History
            </h2>
            <p className="text-xs text-slate-500">
              {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}{' '}
              synced to your account
            </p>
          </div>

          {/* Category Filter Pills */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter expenses by category"
          >
            {(['All', ...CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {expenses.length === 0
                ? 'No expenses logged in your account yet.'
                : `No expenses in ${selectedCategory}.`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {expenses.length === 0
                ? 'Add your first canteen, travel, or UPI spend to start tracking across devices.'
                : 'Switch the filter above or add a new expense.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('add-expense')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Expense
              </button>
              {expenses.length === 0 && importableLocalCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenLocalImport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                  Import Local Data ({importableLocalCount})
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100" aria-label="Expenses list">
            {filteredExpenses.map((expense) => {
              const meta = CATEGORY_META[expense.category]
              return (
                <li
                  key={expense.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-2 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                    >
                      <CategoryIcon category={expense.category} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {expense.category}
                        </span>
                        {expense.legacyImportId && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Imported
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-600">
                        {expense.note || 'No note added'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDate(expense.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                    <span className="mr-1 text-sm font-bold text-slate-900 sm:text-base">
                      {formatINR(expense.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRequestEdit(expense)}
                      aria-label={`Edit ${expense.category} expense of ${formatINR(expense.amount)}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(expense)}
                      aria-label={`Delete ${expense.category} expense of ${formatINR(expense.amount)}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Cloud Storage & Privacy Notice */}
      <footer className="rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3.5 text-xs text-slate-600">
        <div className="flex items-start gap-2.5">
          <Cloud
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-semibold text-slate-800">
              Private Supabase Cloud Sync:
            </strong>{' '}
            Your expenses, monthly budget, and savings goal are stored securely
            in your Supabase account with Row Level Security so only you can
            access them. Any earlier browser-local backup stays safely untouched.
          </p>
        </div>
      </footer>
    </div>
  )
}
