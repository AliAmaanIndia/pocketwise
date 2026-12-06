import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react'
import { BudgetEditModal } from './components/BudgetEditModal'
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal'
import { EditExpenseModal } from './components/EditExpenseModal'
import { LocalImportModal } from './components/LocalImportModal'
import { Navbar } from './components/Navbar'
import { useAuth } from './context/AuthContext'
import { AddExpenseScreen } from './screens/AddExpenseScreen'
import { DashboardScreen } from './screens/DashboardScreen'
import { InsightsScreen } from './screens/InsightsScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { ForgotPasswordScreen } from './screens/auth/ForgotPasswordScreen'
import { LoginScreen } from './screens/auth/LoginScreen'
import { ResetPasswordScreen } from './screens/auth/ResetPasswordScreen'
import { SignupScreen } from './screens/auth/SignupScreen'
import {
  createExpenseInCloud,
  deleteExpenseInCloud,
  fetchUserFinanceData,
  importLocalRecordsToCloud,
  saveBudgetAndGoalInCloud,
  updateExpenseInCloud,
} from './services/financeService'
import { AuthScreen, Category, Expense, PocketWiseState, Screen } from './types'
import {
  APP_SCREEN_PATHS,
  AUTH_SCREEN_PATHS,
  parseAppScreenFromPath,
  parseAuthScreenFromPath,
  pushPath,
} from './utils/authRouting'
import { calculateSummary } from './utils/calculations'
import { formatINR } from './utils/format'
import {
  hideNativeSplashScreen,
  initializeNativeAndroidUI,
  registerAndroidBackButton,
} from './utils/mobile'
import { readLegacyLocalState } from './utils/storage'

const DEFAULT_MONTHLY_BUDGET = 5000
const DEFAULT_SAVINGS_GOAL = 1000

export function App() {
  const {
    user,
    session,
    isLoading,
    isConfigured,
    isPasswordRecovery,
    authBanner,
    clearAuthBanner,
    signOut,
  } = useAuth()

  const activeUserId = user?.id ?? null

  // Supabase-backed private financial state (in-memory only; wiped on logout/account switch)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [monthlyBudget, setMonthlyBudget] = useState<number>(
    DEFAULT_MONTHLY_BUDGET
  )
  const [savingsGoal, setSavingsGoal] = useState<number>(DEFAULT_SAVINGS_GOAL)
  const [savingsGoalId, setSavingsGoalId] = useState<string | null>(null)
  const [hasSavedBudget, setHasSavedBudget] = useState(false)
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(
    null
  )
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)

  // Read-only reference to any pre-cloud localStorage backup (never deleted or overwritten)
  const [legacyLocalState] = useState<PocketWiseState | null>(() =>
    readLegacyLocalState()
  )
  const [dismissedImportUsers, setDismissedImportUsers] = useState<Set<string>>(
    () => new Set()
  )

  const [currentScreen, setCurrentScreen] = useState<Screen>(() => {
    return parseAppScreenFromPath(window.location.pathname) ?? 'dashboard'
  })
  const [authScreen, setAuthScreen] = useState<AuthScreen>(() => {
    return parseAuthScreenFromPath(window.location.pathname) ?? 'login'
  })
  const [redirectNotice, setRedirectNotice] = useState<string | null>(() => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/'
    if (
      path === '/dashboard' ||
      path === '/add-expense' ||
      path === '/insights' ||
      path === '/profile'
    ) {
      return 'Please log in to access your PocketWise account.'
    }
    return null
  })
  const [loginSuccessNotice, setLoginSuccessNotice] = useState<string | null>(
    null
  )

  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false)
  const [isLocalImportOpen, setIsLocalImportOpen] = useState(false)
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | null>(null)
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  )
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  )

  const fetchSeqRef = useRef(0)
  const backHandlerRef = useRef<() => boolean>(() => false)

  // Configure native Android status bar & keyboard once on startup
  useEffect(() => {
    let cleanup: (() => void) | undefined
    void initializeNativeAndroidUI().then((fn) => {
      cleanup = fn
    })
    return () => {
      cleanup?.()
    }
  }, [])

  // Hide native Android splash screen once auth bootstrap finishes
  useEffect(() => {
    if (!isLoading) {
      void hideNativeSplashScreen()
    }
  }, [isLoading])

  // Track device network status for clear offline messaging
  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Keep latest back-button logic in a ref so the native Capacitor listener registers once
  backHandlerRef.current = () => {
    if (isLocalImportOpen) {
      setIsLocalImportOpen(false)
      return true
    }
    if (isBudgetModalOpen) {
      setIsBudgetModalOpen(false)
      return true
    }
    if (expenseToEdit) {
      setExpenseToEdit(null)
      return true
    }
    if (expenseToDelete) {
      setExpenseToDelete(null)
      return true
    }
    if (session) {
      if (currentScreen !== 'dashboard') {
        setCurrentScreen('dashboard')
        pushPath(APP_SCREEN_PATHS.dashboard)
        return true
      }
      return false
    }
    if (authScreen !== 'login') {
      setAuthScreen('login')
      pushPath(AUTH_SCREEN_PATHS.login)
      return true
    }
    return false
  }

  // Register Android hardware/gesture Back button once on mount
  useEffect(() => {
    let cleanup: (() => void) | undefined
    void registerAndroidBackButton(() => backHandlerRef.current()).then(
      (fn) => {
        cleanup = fn
      }
    )
    return () => {
      cleanup?.()
    }
  }, [])

  const clearPrivateState = useCallback(() => {
    setExpenses([])
    setMonthlyBudget(DEFAULT_MONTHLY_BUDGET)
    setSavingsGoal(DEFAULT_SAVINGS_GOAL)
    setSavingsGoalId(null)
    setHasSavedBudget(false)
    setProfileDisplayName(null)
    setDataError(null)
    setIsBudgetModalOpen(false)
    setIsLocalImportOpen(false)
    setExpenseToEdit(null)
    setExpenseToDelete(null)
  }, [])

  const loadCloudData = useCallback(async (uid: string) => {
    const seq = ++fetchSeqRef.current
    setIsLoadingData(true)
    setDataError(null)
    try {
      const data = await fetchUserFinanceData(uid)
      if (seq !== fetchSeqRef.current) return
      setExpenses(data.expenses)
      setMonthlyBudget(data.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET)
      setHasSavedBudget(data.monthlyBudget !== null)
      setSavingsGoal(data.savingsGoal ?? DEFAULT_SAVINGS_GOAL)
      setSavingsGoalId(data.savingsGoalId)
      setProfileDisplayName(data.profileDisplayName)
    } catch (err) {
      if (seq !== fetchSeqRef.current) return
      setDataError(
        err instanceof Error
          ? err.message
          : 'Could not load your financial records from Supabase.'
      )
    } finally {
      if (seq === fetchSeqRef.current) {
        setIsLoadingData(false)
      }
    }
  }, [])

  // Immediately clear cached private financial info whenever the user logs out or switches accounts
  useEffect(() => {
    fetchSeqRef.current += 1
    clearPrivateState()

    if (!activeUserId) {
      setIsLoadingData(false)
      setToast(null)
      return
    }

    void loadCloudData(activeUserId)
  }, [activeUserId, clearPrivateState, loadCloudData])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  // Forward verified auth banners to the in-app toast once signed in
  useEffect(() => {
    if (session && authBanner?.type === 'success') {
      showToast(authBanner.message)
      clearAuthBanner()
    }
  }, [session, authBanner, showToast, clearAuthBanner])

  // Sync browser back/forward navigation with protected vs auth screens
  useEffect(() => {
    const handlePopState = () => {
      const pathname = window.location.pathname
      const parsedAuth = parseAuthScreenFromPath(pathname)
      const parsedApp = parseAppScreenFromPath(pathname)

      if (isPasswordRecovery || parsedAuth === 'reset-password') {
        setAuthScreen('reset-password')
        return
      }

      if (session) {
        if (parsedApp) {
          setCurrentScreen(parsedApp)
        } else {
          setCurrentScreen('dashboard')
          pushPath(APP_SCREEN_PATHS.dashboard, true)
        }
      } else {
        if (parsedAuth) {
          setAuthScreen(parsedAuth)
          setRedirectNotice(null)
        } else {
          if (parsedApp && pathname !== '/') {
            setCurrentScreen(parsedApp)
            setRedirectNotice('Please log in to access that protected screen.')
          }
          setAuthScreen('login')
          pushPath(AUTH_SCREEN_PATHS.login, true)
        }
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [session, isPasswordRecovery])

  // Enforce protected route URL sync whenever auth state finishes resolving
  useEffect(() => {
    if (isLoading) return

    if (isPasswordRecovery) {
      setAuthScreen('reset-password')
      pushPath(AUTH_SCREEN_PATHS['reset-password'], true)
      return
    }

    if (session) {
      setRedirectNotice(null)
      setLoginSuccessNotice(null)
      setAuthScreen('login')
      const parsedApp = parseAppScreenFromPath(window.location.pathname)
      const targetScreen = parsedApp ?? currentScreen
      setCurrentScreen(targetScreen)
      pushPath(APP_SCREEN_PATHS[targetScreen], true)
    } else {
      const parsedAuth = parseAuthScreenFromPath(window.location.pathname)
      if (parsedAuth) {
        setAuthScreen(parsedAuth)
      } else {
        setAuthScreen('login')
        pushPath(AUTH_SCREEN_PATHS.login, true)
      }
    }
  }, [isLoading, session, isPasswordRecovery, currentScreen])

  const summary = useMemo(
    () => calculateSummary(expenses, monthlyBudget, savingsGoal),
    [expenses, monthlyBudget, savingsGoal]
  )

  const existingLegacyIds = useMemo(() => {
    const ids = new Set<string>()
    for (const exp of expenses) {
      if (exp.legacyImportId) {
        ids.add(exp.legacyImportId)
      }
    }
    return ids
  }, [expenses])

  const importableLocalCount = useMemo(() => {
    if (!legacyLocalState) return 0
    return legacyLocalState.expenses.filter(
      (e) => !existingLegacyIds.has(e.id)
    ).length
  }, [legacyLocalState, existingLegacyIds])

  const showImportBanner = Boolean(
    activeUserId &&
      !isLoadingData &&
      !dataError &&
      importableLocalCount > 0 &&
      !dismissedImportUsers.has(activeUserId)
  )

  const displayName = useMemo(() => {
    if (profileDisplayName) return profileDisplayName
    const raw = user?.user_metadata?.display_name
    if (typeof raw === 'string' && raw.trim()) return raw.trim()
    return user?.email?.split('@')[0] || undefined
  }, [profileDisplayName, user])

  const handleNavigate = useCallback((screen: Screen) => {
    setCurrentScreen(screen)
    pushPath(APP_SCREEN_PATHS[screen])
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const handleNavigateAuth = useCallback((screen: AuthScreen) => {
    setAuthScreen(screen)
    setRedirectNotice(null)
    if (screen !== 'login') {
      setLoginSuccessNotice(null)
    }
    pushPath(AUTH_SCREEN_PATHS[screen])
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      const result = await signOut()
      if (result.error) {
        showToast(result.error)
      } else {
        fetchSeqRef.current += 1
        clearPrivateState()
        setToast(null)
        setLoginSuccessNotice('You have been logged out safely.')
        setAuthScreen('login')
        pushPath(AUTH_SCREEN_PATHS.login, true)
      }
    } finally {
      setIsLoggingOut(false)
    }
  }, [isLoggingOut, signOut, showToast, clearPrivateState])

  const handleAddExpense = async (data: {
    amount: number
    category: Category
    note: string
    date: string
  }) => {
    if (!activeUserId) {
      throw new Error('Please log in to save expenses.')
    }
    const created = await createExpenseInCloud(activeUserId, data)
    setExpenses((prev) =>
      [created, ...prev].sort((a, b) => b.date.localeCompare(a.date))
    )
    setCurrentScreen('dashboard')
    pushPath(APP_SCREEN_PATHS.dashboard)
    showToast(`${formatINR(created.amount)} expense added successfully!`)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const handleUpdateExpense = async (
    expenseId: string,
    data: {
      amount: number
      category: Category
      note: string
      date: string
    }
  ) => {
    if (!activeUserId) {
      throw new Error('Please log in to edit expenses.')
    }
    const updated = await updateExpenseInCloud(activeUserId, expenseId, data)
    setExpenses((prev) =>
      prev
        .map((item) => (item.id === expenseId ? updated : item))
        .sort((a, b) => b.date.localeCompare(a.date))
    )
    showToast(`Updated ${updated.category} expense (${formatINR(updated.amount)}).`)
  }

  const handleConfirmDelete = async (id: string) => {
    if (!activeUserId) {
      throw new Error('Please log in to delete expenses.')
    }
    const target = expenses.find((e) => e.id === id)
    await deleteExpenseInCloud(activeUserId, id)
    setExpenses((prev) => prev.filter((e) => e.id !== id))
    setExpenseToDelete(null)
    if (target) {
      showToast(
        `Deleted ${target.category} expense (${formatINR(target.amount)}).`
      )
    }
  }

  const handleUpdateBudget = async (
    nextMonthlyBudget: number,
    nextSavingsGoal: number
  ) => {
    if (!activeUserId) {
      throw new Error('Please log in to save your budget.')
    }
    const saved = await saveBudgetAndGoalInCloud(activeUserId, {
      monthlyBudget: nextMonthlyBudget,
      savingsGoal: nextSavingsGoal,
      existingSavingsGoalId: savingsGoalId,
    })
    setMonthlyBudget(saved.monthlyBudget)
    setSavingsGoal(saved.savingsGoal)
    setSavingsGoalId(saved.savingsGoalId)
    setHasSavedBudget(true)
    showToast(
      `Updated budget to ${formatINR(saved.monthlyBudget)} and savings goal to ${formatINR(saved.savingsGoal)}.`
    )
  }

  const handleConfirmLocalImport = async (options: {
    selectedExpenses: Expense[]
    importBudgetAndGoal: boolean
  }) => {
    if (!activeUserId || !legacyLocalState) {
      throw new Error('No signed-in account or local data available.')
    }

    const result = await importLocalRecordsToCloud(activeUserId, {
      expenses: options.selectedExpenses,
      existingLegacyIds,
      importBudgetAndGoal: options.importBudgetAndGoal,
      monthlyBudget: legacyLocalState.monthlyBudget,
      savingsGoal: legacyLocalState.savingsGoal,
      existingSavingsGoalId: savingsGoalId,
    })

    // Re-sync from Supabase so totals, history, and Insights stay 100% consistent
    await loadCloudData(activeUserId)
    setDismissedImportUsers((prev) => new Set(prev).add(activeUserId))

    const parts: string[] = []
    if (result.importedExpenses.length > 0) {
      parts.push(
        `Imported ${result.importedExpenses.length} ${
          result.importedExpenses.length === 1 ? 'expense' : 'expenses'
        }`
      )
    }
    if (result.budgetImported) {
      parts.push('budget & savings goal')
    }
    if (result.skippedCount > 0) {
      parts.push(`skipped ${result.skippedCount} duplicate(s)`)
    }
    showToast(
      parts.length > 0
        ? `${parts.join(' · ')}. Your local backup was preserved.`
        : 'All selected local records were already imported.'
    )
  }

  // 1. Missing Supabase environment configuration guard
  if (!isConfigured) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 text-amber-700">
            <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h1 className="text-lg font-bold text-slate-900">
              Supabase Setup Required
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Add{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_PUBLISHABLE_KEY
            </code>{' '}
            to{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>{' '}
            and restart Vite to enable student authentication.
          </p>
        </div>
      </div>
    )
  }

  // 2. Initial session check loading state (prevents flashing protected content)
  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-md">
          <Wallet className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Loader2
            className="h-4 w-4 animate-spin text-teal-600"
            aria-hidden="true"
          />
          <span>Checking your PocketWise session...</span>
        </div>
      </div>
    )
  }

  // 3. Password recovery screen takes priority whenever a recovery link is opened
  if (isPasswordRecovery || (!session && authScreen === 'reset-password')) {
    return (
      <ResetPasswordScreen
        onNavigateAuth={handleNavigateAuth}
        onPasswordUpdated={() => {
          setAuthScreen('login')
          setCurrentScreen('dashboard')
          pushPath(APP_SCREEN_PATHS.dashboard, true)
          showToast('Password updated successfully!')
        }}
      />
    )
  }

  // 4. Unauthenticated routes (Protected screens require an active Supabase session)
  if (!session) {
    if (authScreen === 'signup') {
      return <SignupScreen onNavigateAuth={handleNavigateAuth} />
    }
    if (authScreen === 'forgot-password') {
      return <ForgotPasswordScreen onNavigateAuth={handleNavigateAuth} />
    }
    return (
      <LoginScreen
        onNavigateAuth={handleNavigateAuth}
        redirectNotice={redirectNotice}
        successNotice={loginSuccessNotice}
      />
    )
  }

  // 5. Protected authenticated application screens (Supabase-backed)
  return (
    <div className="pb-mobile-nav-safe min-h-[100dvh] bg-slate-50 sm:pb-12">
      <Navbar
        currentScreen={currentScreen}
        displayName={displayName}
        isLoggingOut={isLoggingOut}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        {isOffline && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
          >
            <WifiOff
              className="h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>
              You are offline. Reconnect to the internet to sync expenses,
              budgets, and savings goals with Supabase.
            </span>
          </div>
        )}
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
            expenses={expenses}
            hasSavedBudget={hasSavedBudget}
            isLoadingData={isLoadingData}
            dataError={dataError}
            showImportBanner={showImportBanner}
            importableLocalCount={importableLocalCount}
            onRetryLoad={() => {
              if (activeUserId) void loadCloudData(activeUserId)
            }}
            onNavigate={handleNavigate}
            onOpenBudgetEdit={() => setIsBudgetModalOpen(true)}
            onRequestEdit={(expense) => setExpenseToEdit(expense)}
            onRequestDelete={(expense) => setExpenseToDelete(expense)}
            onOpenLocalImport={() => setIsLocalImportOpen(true)}
            onDismissImportBanner={() => {
              if (activeUserId) {
                setDismissedImportUsers((prev) =>
                  new Set(prev).add(activeUserId)
                )
              }
            }}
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
            expenses={expenses}
            isLoadingData={isLoadingData}
            dataError={dataError}
            onRetryLoad={() => {
              if (activeUserId) void loadCloudData(activeUserId)
            }}
            onNavigate={handleNavigate}
          />
        )}

        {currentScreen === 'profile' && (
          <ProfileScreen
            summary={summary}
            expenses={expenses}
            profileDisplayName={profileDisplayName}
            legacyLocalState={legacyLocalState}
            importableLocalCount={importableLocalCount}
            onNavigate={handleNavigate}
            onNotify={showToast}
            onDisplayNameSynced={(name) => setProfileDisplayName(name)}
            onOpenLocalImport={() => setIsLocalImportOpen(true)}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        )}
      </main>

      <BudgetEditModal
        isOpen={isBudgetModalOpen}
        monthlyBudget={monthlyBudget}
        savingsGoal={savingsGoal}
        onSave={handleUpdateBudget}
        onClose={() => setIsBudgetModalOpen(false)}
      />

      <EditExpenseModal
        expense={expenseToEdit}
        onSave={handleUpdateExpense}
        onClose={() => setExpenseToEdit(null)}
      />

      <ConfirmDeleteModal
        expense={expenseToDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => setExpenseToDelete(null)}
      />

      <LocalImportModal
        isOpen={isLocalImportOpen}
        localState={legacyLocalState}
        existingLegacyIds={existingLegacyIds}
        accountDisplayName={displayName ?? 'Student'}
        accountEmail={user?.email ?? ''}
        onConfirmImport={handleConfirmLocalImport}
        onClose={() => setIsLocalImportOpen(false)}
      />
    </div>
  )
}

export default App
