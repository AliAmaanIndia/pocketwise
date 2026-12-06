import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import {
  PlayButton,
  PlayCard,
  PlayEmptyState,
  PlaySkeleton,
} from '../components/ui/PlayUI'
import { CATEGORIES, CATEGORY_META } from '../data/demoData'
import { calculateMonthlyTotal } from '../engine/financialEngine'
import { Category, Expense, Screen } from '../types'
import {
  formatINR,
  formatMonthLabel,
  formatShortDateGroup,
  getCurrentMonthPrefix,
} from '../utils/format'

interface ActivityScreenProps {
  expenses: Expense[]
  isLoadingData: boolean
  dataError: string | null
  onRetryLoad: () => void
  onNavigate: (screen: Screen) => void
  onRequestEdit: (expense: Expense) => void
  onRequestDelete: (expense: Expense) => void
}

export function ActivityScreen({
  expenses,
  isLoadingData,
  dataError,
  onRetryLoad,
  onNavigate,
  onRequestEdit,
  onRequestDelete,
}: ActivityScreenProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All')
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

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return expenses.filter((exp) => {
      if (selectedMonth !== 'all' && !exp.date.startsWith(selectedMonth)) {
        return false
      }
      if (selectedCategory !== 'All' && exp.category !== selectedCategory) {
        return false
      }
      if (q) {
        const hay = `${exp.category} ${exp.note} ${exp.date}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [expenses, selectedMonth, selectedCategory, searchQuery])

  const filteredTotal = useMemo(
    () => calculateMonthlyTotal(filteredExpenses),
    [filteredExpenses]
  )

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Expense[]>()
    for (const exp of filteredExpenses) {
      const list = map.get(exp.date) ?? []
      list.push(exp)
      map.set(exp.date, list)
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [filteredExpenses])

  if (isLoadingData) {
    return (
      <div className="space-y-4">
        <PlaySkeleton className="h-28 w-full" />
        <PlaySkeleton className="h-14 w-full" />
        <PlaySkeleton className="h-56 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header & Summary Card */}
      <PlayCard tone="cream" className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#263B30]">
              Transaction Activity
            </h1>
            <p className="mt-0.5 text-xs text-[#4D6357]">
              Search, filter, and edit your Supabase-synced expenses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#C5B3FF] bg-[#DCD0FF] px-4 py-2 font-display text-xs font-bold text-[#1E1539]"
          >
            <PieChart className="h-3.5 w-3.5" aria-hidden="true" />
            Analytics
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3.5 border border-[#E3EBDF]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4D6357]">
              {selectedMonth === 'all'
                ? 'All-Time Filtered Total'
                : `${formatMonthLabel(selectedMonth)} Total`}
            </p>
            <p className="font-display text-2xl font-bold tabular-nums text-[#263B30]">
              {formatINR(filteredTotal)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#4D6357]" aria-hidden="true" />
            <label htmlFor="activity-month-select" className="sr-only">
              Select reporting month
            </label>
            <select
              id="activity-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[40px] rounded-full border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-3.5 py-1.5 text-xs font-semibold text-[#263B30] focus:border-[#367E50] focus:outline-none"
            >
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {formatMonthLabel(month)}
                </option>
              ))}
              <option value="all">All Months</option>
            </select>
          </div>
        </div>
      </PlayCard>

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

      {/* Search & Category Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F9688]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, categories, or dates..."
            aria-label="Search transactions"
            className="w-full rounded-full border-[1.5px] border-[#D0E8D8] bg-white py-3 pl-11 pr-10 text-sm text-[#263B30] placeholder:text-[#7F9688] focus:border-[#367E50] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#EEF2EB] text-[#4D6357]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by category"
        >
          {(['All', ...CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#367E50] text-white'
                    : 'border border-[#D0E8D8] bg-white text-[#263B30] hover:bg-[#EEF2EB]'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>
      </div>

      {/* Grouped Transaction List */}
      {groupedByDate.length === 0 ? (
        <PlayEmptyState
          expression={expenses.length === 0 ? 'curious' : 'thinking'}
          title={
            expenses.length === 0
              ? 'No transactions logged yet'
              : 'No matching expenses found'
          }
          description={
            expenses.length === 0
              ? 'Start recording expenses to build a clear, searchable history.'
              : 'Try clearing your search filter or switching to All Months.'
          }
          action={
            expenses.length === 0 ? (
              <PlayButton
                icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
                onClick={() => onNavigate('add-expense')}
              >
                Add Expense
              </PlayButton>
            ) : (
              <PlayButton
                variant="secondary"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('All')
                  setSelectedMonth('all')
                }}
              >
                Show All Transactions
              </PlayButton>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([isoDate, items]) => {
            const dayTotal = calculateMonthlyTotal(items)
            return (
              <section key={isoDate} aria-label={`Expenses on ${isoDate}`}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="font-display text-sm font-bold text-[#4D6357]">
                    {formatShortDateGroup(isoDate)}
                  </h2>
                  <span className="font-display text-xs font-bold tabular-nums text-[#4D6357]">
                    {formatINR(dayTotal)}
                  </span>
                </div>

                <PlayCard tone="white" className="divide-y divide-[#EEF2EB] p-2">
                  {items.map((exp) => {
                    const meta = CATEGORY_META[exp.category]
                    return (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between gap-3 rounded-2xl px-3 py-3 hover:bg-[#FFF9F0]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${meta.bgSoft} ${meta.text} ${meta.border}`}
                          >
                            <CategoryIcon
                              category={exp.category}
                              className="h-5 w-5"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-semibold text-[#263B30]">
                              {exp.note || exp.category}
                            </p>
                            <p className="text-xs text-[#4D6357]">
                              {exp.category}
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
                            className="flex h-9 w-9 items-center justify-center rounded-full text-[#4D6357] hover:bg-[#EEF2EB]"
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
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
