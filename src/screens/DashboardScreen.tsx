import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CloudUpload,
  Pencil,
  PieChart,
  PiggyBank,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { PipCharacter, PipExpression } from '../components/pip/PipCharacter'
import {
  PlayButton,
  PlayCard,
  PlayEmptyState,
  PlayProgressBar,
  PlaySkeleton,
} from '../components/ui/PlayUI'
import { CATEGORY_META } from '../data/demoData'
import {
  calculateMonthlyTotal,
  calculateRemainingBudget,
  calculateSavingsGoalProgress,
} from '../engine/financialEngine'
import { Expense, FinancialSummary, SavingsGoalItem, Screen } from '../types'
import { generateSavingTips } from '../utils/calculations'
import {
  formatDate,
  formatINR,
  formatMonthLabel,
  getCurrentMonthPrefix,
} from '../utils/format'

interface DashboardScreenProps {
  displayName?: string
  summary: FinancialSummary
  expenses: Expense[]
  savingsGoals: SavingsGoalItem[]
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

const PIP_GREETING_LINES = [
  'Small calm steps grow big savings.',
  'Every rupee tracked brings peace of mind.',
  'Checking in today? You are already winning.',
  'Need help deciding on a purchase? Just ask Pip!',
]

export function DashboardScreen({
  displayName,
  summary,
  expenses,
  savingsGoals,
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
  const [pipNoteIdx, setPipNoteIdx] = useState(0)

  const currentMonth = getCurrentMonthPrefix()
  const currentMonthLabel = formatMonthLabel(currentMonth)

  const currentMonthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(currentMonth)),
    [expenses, currentMonth]
  )
  const monthSpent = useMemo(
    () => calculateMonthlyTotal(currentMonthExpenses),
    [currentMonthExpenses]
  )
  const budgetState = useMemo(
    () => calculateRemainingBudget(hasSavedBudget ? summary.monthlyBudget : null, monthSpent),
    [hasSavedBudget, summary.monthlyBudget, monthSpent]
  )

  const primaryGoal = savingsGoals[0] ?? null
  const goalProgress = useMemo(
    () =>
      primaryGoal
        ? calculateSavingsGoalProgress(
            primaryGoal.targetAmount,
            primaryGoal.savedAmount
          )
        : null,
    [primaryGoal]
  )

  const recentExpenses = useMemo(() => expenses.slice(0, 5), [expenses])
  const topTip = useMemo(() => {
    const tips = generateSavingTips(summary, currentMonthExpenses)
    return tips[0] ?? null
  }, [summary, currentMonthExpenses])

  const pipExpression: PipExpression = useMemo(() => {
    if (goalProgress?.status === 'completed') return 'celebrating'
    if (budgetState.status === 'exceeded') return 'encouraging'
    if (budgetState.status === 'approaching') return 'thinking'
    if (expenses.length === 0) return 'waving'
    return 'happy'
  }, [goalProgress, budgetState.status, expenses.length])

  const heroMessage = useMemo(() => {
    if (budgetState.status === 'exceeded') {
      return `You're ${formatINR(budgetState.overBudgetBy)} over your ${currentMonthLabel} budget — let's adjust calmly together.`
    }
    if (budgetState.status === 'approaching') {
      return `You've used ${budgetState.utilizationPercent}% of your ${currentMonthLabel} budget. Keeping essentials first!`
    }
    if (!hasSavedBudget) {
      return 'Set a monthly budget so I can track your remaining monthly cushion cleanly.'
    }
    return PIP_GREETING_LINES[pipNoteIdx % PIP_GREETING_LINES.length]
  }, [budgetState, currentMonthLabel, hasSavedBudget, pipNoteIdx])

  if (isLoadingData) {
    return (
      <div className="space-y-4">
        <PlaySkeleton className="h-44 w-full" />
        <div className="grid grid-cols-2 gap-3.5">
          <PlaySkeleton className="h-32 w-full" />
          <PlaySkeleton className="h-32 w-full" />
        </div>
        <PlaySkeleton className="h-28 w-full" />
        <PlaySkeleton className="h-52 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {dataError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-[1.5px] border-[#FFB8A9] bg-[#FFF0EE] px-4 py-3.5 text-sm text-[#BA1A1A]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{dataError}</span>
          </div>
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

      {/* Preserved Optional One-Time Local Data Import Banner */}
      {showImportBanner && (
        <PlayCard tone="lavender" className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#1E1539]">
                <CloudUpload className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-[#1E1539]">
                  {importableLocalCount} pre-cloud{' '}
                  {importableLocalCount === 1 ? 'record' : 'records'} found on this
                  device
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[#1E1539]/80">
                  Your local backup is untouched. Review and explicitly confirm
                  before copying records into your Supabase account.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <PlayButton
                    size="sm"
                    variant="primary"
                    onClick={onOpenLocalImport}
                  >
                    Review &amp; Import
                  </PlayButton>
                  <button
                    type="button"
                    onClick={onDismissImportBanner}
                    className="min-h-[38px] rounded-full bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-[#1E1539] hover:bg-white"
                  >
                    Not now
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissImportBanner}
              aria-label="Dismiss import banner"
              className="rounded-full p-1 text-[#1E1539]/70 hover:bg-white/50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </PlayCard>
      )}

      {/* Pip Greeting & Companion Hero Card */}
      <section aria-label="Welcome and companion status">
        <PlayCard tone="mint" className="relative overflow-hidden p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-3 py-1 text-[11px] font-semibold text-[#07381E]">
                {currentMonthLabel}
              </span>
              <h1 className="mt-2 font-display text-2xl font-bold leading-snug text-[#07381E] sm:text-3xl">
                Hey{displayName ? `, ${displayName}` : ''}!
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#07381E]/85">
                {heroMessage}
              </p>
            </div>
            <div className="shrink-0">
              <PipCharacter
                expression={pipExpression}
                size="md"
                interactive
                animateFloat
                onTap={() => setPipNoteIdx((prev) => prev + 1)}
                ariaLabel="Tap Pip for an encouraging message"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <PlayButton
              variant="primary"
              size="md"
              icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
              onClick={() => onNavigate('add-expense')}
            >
              Add Expense
            </PlayButton>
            <button
              type="button"
              onClick={() => onNavigate('ask-pip')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#C5B3FF] bg-[#DCD0FF] px-5 py-2.5 font-display text-sm font-semibold text-[#1E1539] shadow-[0_3px_0_#BBA6FA] transition-transform active:translate-y-[2px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Ask Pip
            </button>
          </div>
        </PlayCard>
      </section>

      {/* Bento Financial Summary Grid */}
      <section
        aria-label="Monthly budget and spending summary"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
      >
        {/* Remaining Monthly Budget */}
        <PlayCard tone="white" className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#4D6357]">
                Remaining Monthly Budget
              </p>
              {hasSavedBudget ? (
                <p
                  className={`mt-1 font-display text-3xl font-bold tabular-nums ${
                    budgetState.status === 'exceeded'
                      ? 'text-[#BA1A1A]'
                      : 'text-[#263B30]'
                  }`}
                >
                  {formatINR(budgetState.remaining)}
                </p>
              ) : (
                <p className="mt-1 font-display text-xl font-bold text-[#4D6357]">
                  No budget set yet
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenBudgetEdit}
              aria-label="Edit monthly budget"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2EB] text-[#263B30] hover:bg-[#B9EBC5]"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 space-y-2">
            {hasSavedBudget ? (
              <>
                <PlayProgressBar
                  percent={budgetState.utilizationPercent}
                  tone={
                    budgetState.status === 'exceeded'
                      ? 'danger'
                      : budgetState.status === 'approaching'
                        ? 'warning'
                        : 'primary'
                  }
                  label="Monthly budget utilization"
                />
                <div className="flex items-center justify-between text-xs text-[#4D6357]">
                  <span className="tabular-nums">
                    Budget: {formatINR(budgetState.monthlyBudget)}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {budgetState.utilizationPercent.toFixed(0)}% used
                  </span>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenBudgetEdit}
                className="text-xs font-semibold text-[#367E50] hover:underline"
              >
                Set your {currentMonthLabel} budget →
              </button>
            )}
          </div>
        </PlayCard>

        {/* Spent This Month */}
        <PlayCard tone="cream" className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#4D6357]">
                Spent in {currentMonthLabel}
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#263B30]">
                {formatINR(monthSpent)}
              </p>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold tabular-nums text-[#263B30] border border-[#E3EBDF]">
              {currentMonthExpenses.length}{' '}
              {currentMonthExpenses.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E7E2D9] pt-3">
            <span className="text-xs text-[#4D6357]">
              Personal tracked total
            </span>
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#367E50] hover:underline"
            >
              View Activity
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </PlayCard>
      </section>

      {/* Quick Destinations: Budgets, Savings Goals, Analytics */}
      <section aria-label="Financial tools" className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('budgets')}
          className="flex min-h-[82px] flex-col items-start justify-between rounded-3xl border-[1.5px] border-[#F2C36B] bg-[#FFD98E]/75 p-3.5 text-left transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
        >
          <SlidersHorizontal
            className="h-5 w-5 text-[#402D00]"
            aria-hidden="true"
          />
          <div className="mt-2">
            <span className="block font-display text-sm font-bold text-[#402D00]">
              Budgets
            </span>
            <span className="block text-[11px] text-[#402D00]/80">
              Monthly plan
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('savings-goals')}
          className="flex min-h-[82px] flex-col items-start justify-between rounded-3xl border-[1.5px] border-[#8EB2DE] bg-[#A8C6EA]/70 p-3.5 text-left transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
        >
          <PiggyBank className="h-5 w-5 text-[#11324F]" aria-hidden="true" />
          <div className="mt-2">
            <span className="block font-display text-sm font-bold text-[#11324F]">
              Goals
            </span>
            <span className="block text-[11px] text-[#11324F]/80">
              {savingsGoals.length}{' '}
              {savingsGoals.length === 1 ? 'target' : 'targets'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('insights')}
          className="flex min-h-[82px] flex-col items-start justify-between rounded-3xl border-[1.5px] border-[#C5B3FF] bg-[#DCD0FF]/80 p-3.5 text-left transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
        >
          <PieChart className="h-5 w-5 text-[#1E1539]" aria-hidden="true" />
          <div className="mt-2">
            <span className="block font-display text-sm font-bold text-[#1E1539]">
              Analytics
            </span>
            <span className="block text-[11px] text-[#1E1539]/80">
              Charts &amp; pace
            </span>
          </div>
        </button>
      </section>

      {/* Primary Savings Goal Card */}
      <section aria-label="Savings goal progress">
        <PlayCard tone="white" className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#A8C6EA]/60 text-[#11324F]">
                <PiggyBank className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#263B30]">
                  {primaryGoal ? primaryGoal.title : 'Savings Goals'}
                </h2>
                <p className="text-xs text-[#4D6357]">
                  {primaryGoal && goalProgress
                    ? goalProgress.status === 'completed'
                      ? 'Goal reached! Pip is proud of you.'
                      : `${formatINR(goalProgress.remainingAmount)} left to reach target`
                    : 'Track personal savings targets without moving real funds'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('savings-goals')}
              className="rounded-full bg-[#EEF2EB] px-3.5 py-1.5 text-xs font-semibold text-[#263B30] hover:bg-[#B9EBC5]"
            >
              {primaryGoal ? 'Manage' : 'Create'}
            </button>
          </div>

          {primaryGoal && goalProgress && (
            <div className="mt-4 space-y-2">
              <PlayProgressBar
                percent={goalProgress.percentComplete}
                tone={goalProgress.status === 'completed' ? 'primary' : 'lavender'}
                label="Primary savings goal progress"
              />
              <div className="flex items-center justify-between text-xs text-[#4D6357]">
                <span className="tabular-nums">
                  Tracked: <strong className="text-[#263B30]">{formatINR(goalProgress.savedAmount)}</strong>
                </span>
                <span className="tabular-nums">
                  Target: <strong className="text-[#263B30]">{formatINR(goalProgress.targetAmount)}</strong> ({goalProgress.percentComplete.toFixed(0)}%)
                </span>
              </div>
            </div>
          )}
        </PlayCard>
      </section>

      {/* Contextual Real-Data Insight */}
      {topTip && currentMonthExpenses.length > 0 && (
        <PlayCard tone="cream" className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#367E50] border border-[#D0E8D8]">
                {topTip.metricLabel}
              </span>
              <h3 className="mt-1.5 font-display text-sm font-bold text-[#263B30]">
                {topTip.title}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4D6357]">
                {topTip.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#263B30] border border-[#D0E8D8] hover:bg-[#EEF2EB]"
            >
              Charts
            </button>
          </div>
        </PlayCard>
      )}

      {/* Recent Transactions */}
      <section aria-labelledby="recent-transactions-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="recent-transactions-heading"
            className="font-display text-lg font-bold text-[#263B30]"
          >
            Recent Activity
          </h2>
          {expenses.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#367E50] hover:underline"
            >
              See all ({expenses.length})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {recentExpenses.length === 0 ? (
          <PlayEmptyState
            expression="curious"
            title="No expenses recorded yet"
            description="Log your first canteen meal, metro ride, or stationery purchase to see your live spending overview."
            action={
              <PlayButton
                icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
                onClick={() => onNavigate('add-expense')}
              >
                Add First Expense
              </PlayButton>
            }
          />
        ) : (
          <PlayCard tone="white" className="divide-y divide-[#EEF2EB] p-2">
            {recentExpenses.map((exp) => {
              const meta = CATEGORY_META[exp.category]
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-[#FFF9F0]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                    >
                      <CategoryIcon category={exp.category} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#263B30]">
                        {exp.note || exp.category}
                      </p>
                      <p className="text-xs text-[#4D6357]">
                        {exp.category} · {formatDate(exp.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-display text-base font-bold tabular-nums text-[#263B30]">
                      {formatINR(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRequestEdit(exp)}
                      aria-label={`Edit ${exp.category} expense of ${formatINR(exp.amount)}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#4D6357] hover:bg-[#EEF2EB] hover:text-[#263B30]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(exp)}
                      aria-label={`Delete ${exp.category} expense of ${formatINR(exp.amount)}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#4D6357] hover:bg-[#FFF0EE] hover:text-[#BA1A1A]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            })}
          </PlayCard>
        )}
      </section>
    </div>
  )
}
