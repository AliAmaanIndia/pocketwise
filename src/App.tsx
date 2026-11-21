import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { BudgetEditModal } from './components/BudgetEditModal'
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal'
import { Navbar } from './components/Navbar'
import { INITIAL_DEMO_STATE } from './data/demoData'
import { AddExpenseScreen } from './screens/AddExpenseScreen'
import { DashboardScreen } from './screens/DashboardScreen'
import { InsightsScreen } from './screens/InsightsScreen'
import { Category, Expense, PocketWiseState, Screen } from './types'
import { calculateSummary } from './utils/calculations'
import { formatINR } from './utils/format'
import { loadState, saveState } from './utils/storage'

export function App() {
  const [state, setState] = useState<PocketWiseState>(() => loadState())
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false)
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = (message: string) => {
    setToast({ id: Date.now(), message })
  }

  const summary = useMemo(
    () =>
      calculateSummary(
        state.expenses,
        state.monthlyBudget,
        state.savingsGoal
      ),
    [state.expenses, state.monthlyBudget, state.savingsGoal]
  )

  const hasDemoData = useMemo(
    () => state.expenses.some((e) => e.isDemo),
    [state.expenses]
  )

  const handleNavigate = (screen: Screen) => {
    setCurrentScreen(screen)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAddExpense = (data: {
    amount: number
    category: Category
    note: string
    date: string
  }) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      amount: data.amount,
      category: data.category,
      note: data.note,
      date: data.date,
      isDemo: false,
    }

    setState((prev) => ({
      ...prev,
      expenses: [newExpense, ...prev.expenses],
    }))
    setCurrentScreen('dashboard')
    showToast(`${formatINR(data.amount)} expense added successfully!`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleUpdateBudget = (monthlyBudget: number, savingsGoal: number) => {
    setState((prev) => ({
      ...prev,
      monthlyBudget,
      savingsGoal,
      isUsingDemoBudget: false,
    }))
    showToast(
      `Updated budget to ${formatINR(monthlyBudget)} and savings goal to ${formatINR(savingsGoal)}.`
    )
  }

  const handleConfirmDelete = (id: string) => {
    const target = state.expenses.find((e) => e.id === id)
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }))
    setExpenseToDelete(null)
    if (target) {
      showToast(
        `Deleted ${target.category} expense (${formatINR(target.amount)}).`
      )
    }
  }

  const handleClearDemoData = () => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => !e.isDemo),
    }))
    showToast('Demo expenses cleared. Ready for your own entries!')
  }

  const handleResetDemoData = () => {
    setState(INITIAL_DEMO_STATE)
    showToast('Demo data restored (₹5,000 budget, ₹2,550 spent).')
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 sm:pb-12">
      <Navbar currentScreen={currentScreen} onNavigate={handleNavigate} />

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        {/* Success Confirmation Notification */}
        {toast && (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="sticky top-20 z-20 mb-5 flex items-center justify-between gap-3 rounded-2xl border border-teal-700 bg-teal-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-white"
                aria-hidden="true"
              />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-teal-100 hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {currentScreen === 'dashboard' && (
          <DashboardScreen
            summary={summary}
            expenses={state.expenses}
            hasDemoData={hasDemoData}
            onNavigate={handleNavigate}
            onOpenBudgetEdit={() => setIsBudgetModalOpen(true)}
            onRequestDelete={(expense) => setExpenseToDelete(expense)}
            onClearDemoData={handleClearDemoData}
            onResetDemoData={handleResetDemoData}
          />
        )}

        {currentScreen === 'add-expense' && (
          <AddExpenseScreen
            onSaveExpense={handleAddExpense}
            onCancel={() => handleNavigate('dashboard')}
          />
        )}

        {currentScreen === 'insights' && (
          <InsightsScreen
            summary={summary}
            expenses={state.expenses}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <BudgetEditModal
        isOpen={isBudgetModalOpen}
        monthlyBudget={state.monthlyBudget}
        savingsGoal={state.savingsGoal}
        onSave={handleUpdateBudget}
        onClose={() => setIsBudgetModalOpen(false)}
      />

      <ConfirmDeleteModal
        expense={expenseToDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  )
}

export default App
