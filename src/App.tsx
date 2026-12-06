import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  WifiOff,
  X,
} from 'lucide-react'
import {
  ConversationMemoryState,
  createEmptyMemory,
} from './ai/conversationMemory'
import {
  clearAllPipSessions,
  clearUserPipHistory,
  createNewPipThread,
  deletePipPlan,
  deletePipThread,
  getPipSessionState,
  PipConversationThread,
  savePipPlan,
  selectPipThread,
  setPipConsent,
  setPipMessages,
} from './ai/conversationStore'
import { unloadAndroidModel } from './ai/providers/androidLocalProvider'
import {
  DEFAULT_PRIVACY_CONSENT,
  PipMessage,
  PipPrivacyConsent,
  PipSavedPlan,
} from './ai/types'
import { BudgetEditModal } from './components/BudgetEditModal'
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal'
import { EditExpenseModal } from './components/EditExpenseModal'
import { LocalImportModal } from './components/LocalImportModal'
import { Navbar } from './components/Navbar'
import { PipCharacter } from './components/pip/PipCharacter'
import { useAuth } from './context/AuthContext'
import { ActivityScreen } from './screens/ActivityScreen'
import { AddExpenseScreen } from './screens/AddExpenseScreen'
import { AskPipScreen } from './screens/AskPipScreen'
import { BudgetsScreen } from './screens/BudgetsScreen'
import { DashboardScreen } from './screens/DashboardScreen'
import { InsightsScreen } from './screens/InsightsScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { SavingsGoalsScreen } from './screens/SavingsGoalsScreen'
import { ForgotPasswordScreen } from './screens/auth/ForgotPasswordScreen'
import { LoginScreen } from './screens/auth/LoginScreen'
import { ResetPasswordScreen } from './screens/auth/ResetPasswordScreen'
import { SignupScreen } from './screens/auth/SignupScreen'
import {
  createExpenseInCloud,
  createSavingsGoalInCloud,
  deleteExpenseInCloud,
  deleteSavingsGoalInCloud,
  fetchUserFinanceData,
  importLocalRecordsToCloud,
  saveBudgetAndGoalInCloud,
  saveMonthlyBudgetInCloud,
  updateExpenseInCloud,
  updateSavingsGoalInCloud,
} from './services/financeService'
import {
  AuthScreen,
  Category,
  Expense,
  PocketWiseState,
  SavingsGoalItem,
  Screen,
} from './types'
import {
  APP_SCREEN_PATHS,
  AUTH_SCREEN_PATHS,
  parseAppScreenFromPath,
  parseAuthScreenFromPath,
  pushPath,
} from './utils/authRouting'
import { calculateSummary } from './utils/calculations'
import { formatINR, getCurrentMonthPrefix } from './utils/format'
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
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalItem[]>([])
  const [hasSavedBudget, setHasSavedBudget] = useState(false)
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(
    null
  )
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)

  // Account-isolated in-memory Pip state (never persisted to plaintext localStorage)
  const [pipThreads, setPipThreadsState] = useState<PipConversationThread[]>([])
  const [pipActiveThreadId, setPipActiveThreadId] = useState<string>('')
  const [pipMessages, setPipMessagesState] = useState<PipMessage[]>([])
  const [pipMemory, setPipMemoryState] = useState<ConversationMemoryState>(() =>
    createEmptyMemory()
  )
  const [pipSavedPlans, setPipSavedPlansState] = useState<PipSavedPlan[]>([])
  const [pipConsent, setPipConsentState] = useState<PipPrivacyConsent>({
    ...DEFAULT_PRIVACY_CONSENT,
  })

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
    if (parseAppScreenFromPath(path) && path !== '/') {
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

  useEffect(() => {
    let cleanup: (() => void) | undefined
    void initializeNativeAndroidUI().then((fn) => {
      cleanup = fn
    })
    return () => {
      cleanup?.()
    }
  }, [])

  useEffect(() => {
    if (!isLoading) {
      void hideNativeSplashScreen()
    }
  }, [isLoading])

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

  // Android hardware / gesture Back button navigation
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
    setSavingsGoals([])
    setHasSavedBudget(false)
    setProfileDisplayName(null)
    setDataError(null)
    setIsBudgetModalOpen(false)
    setIsLocalImportOpen(false)
    setExpenseToEdit(null)
    setExpenseToDelete(null)
    setPipThreadsState([])
    setPipActiveThreadId('')
    setPipMessagesState([])
    setPipMemoryState(createEmptyMemory())
    setPipSavedPlansState([])
    setPipConsentState({ ...DEFAULT_PRIVACY_CONSENT })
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
      setSavingsGoals(data.savingsGoals)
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

  // Immediately wipe private financial state & isolate Pip sessions on logout or account switch
  useEffect(() => {
    fetchSeqRef.current += 1
    clearPrivateState()

    if (!activeUserId) {
      clearAllPipSessions()
      void unloadAndroidModel()
      setIsLoadingData(false)
      setToast(null)
      return
    }

    const pipSession = getPipSessionState(activeUserId)
    setPipThreadsState(pipSession.threads)
    setPipActiveThreadId(pipSession.activeThreadId)
    setPipMessagesState(pipSession.messages)
    setPipMemoryState(pipSession.memory)
    setPipSavedPlansState(pipSession.savedPlans)
    setPipConsentState(pipSession.consent)

    void loadCloudData(activeUserId)
  }, [activeUserId, clearPrivateState, loadCloudData])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    if (session && authBanner?.type === 'success') {
      showToast(authBanner.message)
      clearAuthBanner()
    }
  }, [session, authBanner, showToast, clearAuthBanner])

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

  const currentMonthPrefix = getCurrentMonthPrefix()
  const summary = useMemo(
    () =>
      calculateSummary(
        expenses,
        hasSavedBudget ? monthlyBudget : 0,
        savingsGoal,
        currentMonthPrefix
      ),
    [expenses, hasSavedBudget, monthlyBudget, savingsGoal, currentMonthPrefix]
  )

  const recentCategory: Category = expenses[0]?.category ?? 'Food'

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
        clearAllPipSessions()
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

  // Pip multi-conversation session handlers (account-isolated in-memory)
  const syncPipFromStore = useCallback((uid: string) => {
    const snap = getPipSessionState(uid)
    setPipThreadsState(snap.threads)
    setPipActiveThreadId(snap.activeThreadId)
    setPipMessagesState(snap.messages)
    setPipMemoryState(snap.memory)
    setPipSavedPlansState(snap.savedPlans)
    setPipConsentState(snap.consent)
  }, [])

  const handlePipMessagesChange = useCallback(
    (next: PipMessage[], memory?: ConversationMemoryState) => {
      setPipMessagesState(next)
      if (memory) setPipMemoryState(memory)
      if (activeUserId) {
        setPipMessages(activeUserId, next, memory)
        syncPipFromStore(activeUserId)
      }
    },
    [activeUserId, syncPipFromStore]
  )

  const handleCreateNewPipThread = useCallback(() => {
    if (!activeUserId) return
    createNewPipThread(activeUserId)
    syncPipFromStore(activeUserId)
  }, [activeUserId, syncPipFromStore])

  const handleSelectPipThread = useCallback(
    (threadId: string) => {
      if (!activeUserId) return
      selectPipThread(activeUserId, threadId)
      syncPipFromStore(activeUserId)
    },
    [activeUserId, syncPipFromStore]
  )

  const handleDeletePipThread = useCallback(
    (threadId: string) => {
      if (!activeUserId) return
      deletePipThread(activeUserId, threadId)
      syncPipFromStore(activeUserId)
    },
    [activeUserId, syncPipFromStore]
  )

  const handlePipConsentChange = useCallback(
    (next: PipPrivacyConsent) => {
      setPipConsentState(next)
      if (activeUserId) setPipConsent(activeUserId, next)
    },
    [activeUserId]
  )

  const handleSavePipPlan = useCallback(
    (plan: PipSavedPlan) => {
      if (!activeUserId) return
      const updated = savePipPlan(activeUserId, plan)
      setPipSavedPlansState(updated)
      showToast(`Saved "${plan.title}" to your session drafts.`)
    },
    [activeUserId, showToast]
  )

  const handleDeletePipPlan = useCallback(
    (planId: string) => {
      if (!activeUserId) return
      const updated = deletePipPlan(activeUserId, planId)
      setPipSavedPlansState(updated)
    },
    [activeUserId]
  )

  const handleClearPipHistory = useCallback(() => {
    if (!activeUserId) return
    clearUserPipHistory(activeUserId)
    syncPipFromStore(activeUserId)
  }, [activeUserId, syncPipFromStore])

  // Supabase CRUD handlers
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
    showToast(`${formatINR(created.amount)} expense added!`)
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
    await loadCloudData(activeUserId)
    showToast(
      `Updated budget to ${formatINR(saved.monthlyBudget)} & goal to ${formatINR(saved.savingsGoal)}.`
    )
  }

  const handleSaveMonthlyBudgetOnly = async (nextBudget: number) => {
    if (!activeUserId) throw new Error('Please log in to save your budget.')
    const saved = await saveMonthlyBudgetInCloud(activeUserId, nextBudget)
    setMonthlyBudget(saved)
    setHasSavedBudget(true)
    showToast(`Monthly budget updated to ${formatINR(saved)}.`)
  }

  const handleCreateGoal = async (input: {
    title: string
    targetAmount: number
    savedAmount: number
    targetDate: string | null
  }) => {
    if (!activeUserId) throw new Error('Please log in to create a goal.')
    const created = await createSavingsGoalInCloud(activeUserId, input)
    setSavingsGoals((prev) => [created, ...prev])
    setSavingsGoal(created.targetAmount)
    setSavingsGoalId(created.id)
    showToast(`Created savings goal "${created.title}" (${formatINR(created.targetAmount)}).`)
  }

  const handleUpdateGoal = async (
    goalId: string,
    input: {
      title: string
      targetAmount: number
      savedAmount: number
      targetDate: string | null
    }
  ) => {
    if (!activeUserId) throw new Error('Please log in to update a goal.')
    const updated = await updateSavingsGoalInCloud(activeUserId, goalId, input)
    setSavingsGoals((prev) =>
      prev.map((g) => (g.id === goalId ? updated : g))
    )
    if (savingsGoalId === goalId) {
      setSavingsGoal(updated.targetAmount)
    }
    showToast(`Updated "${updated.title}".`)
  }

  const handleDeleteGoal = async (goalId: string) => {
    if (!activeUserId) throw new Error('Please log in to delete a goal.')
    await deleteSavingsGoalInCloud(activeUserId, goalId)
    setSavingsGoals((prev) => {
      const remaining = prev.filter((g) => g.id !== goalId)
      const nextPrimary = remaining[0] ?? null
      setSavingsGoal(nextPrimary?.targetAmount ?? DEFAULT_SAVINGS_GOAL)
      setSavingsGoalId(nextPrimary?.id ?? null)
      return remaining
    })
    showToast('Savings goal deleted.')
  }

  const handleApplyPipPlanToCloud = async (plan: {
    kind: 'monthly_budget' | 'savings_goal'
    monthlyBudget?: number
    savingsGoal?: number
  }) => {
    if (!activeUserId) throw new Error('Please log in first.')
    if (plan.kind === 'monthly_budget' && plan.monthlyBudget) {
      await handleUpdateBudget(
        plan.monthlyBudget,
        plan.savingsGoal ?? savingsGoal
      )
      return
    }
    if (plan.kind === 'savings_goal' && plan.savingsGoal) {
      if (savingsGoals[0]) {
        await handleUpdateGoal(savingsGoals[0].id, {
          title: savingsGoals[0].title,
          targetAmount: plan.savingsGoal,
          savedAmount: savingsGoals[0].savedAmount,
          targetDate: savingsGoals[0].targetDate,
        })
      } else {
        await handleCreateGoal({
          title: 'Pip Savings Plan',
          targetAmount: plan.savingsGoal,
          savedAmount: 0,
          targetDate: null,
        })
      }
    }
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
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#FFF9F0] px-4">
        <div className="play-card w-full max-w-md border-[#F2C36B] p-6">
          <div className="flex items-center gap-3 text-[#755A1C]">
            <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-lg font-bold text-[#263B30]">
              Supabase Setup Required
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#4D6357]">
            Add{' '}
            <code className="rounded bg-[#EEF2EB] px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="rounded bg-[#EEF2EB] px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_PUBLISHABLE_KEY
            </code>{' '}
            to{' '}
            <code className="rounded bg-[#EEF2EB] px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>{' '}
            and restart Vite.
          </p>
        </div>
      </div>
    )
  }

  // 2. Initial session check loading state
  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#FFF9F0] px-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border-[1.5px] border-[#9ADCA9] bg-[#B9EBC5] shadow-sm">
          <PipCharacter expression="happy" size="sm" animateFloat />
        </div>
        <div className="mt-4 flex items-center gap-2 font-display text-sm font-semibold text-[#263B30]">
          <Loader2
            className="h-4 w-4 animate-spin text-[#367E50]"
            aria-hidden="true"
          />
          <span>Waking up Pip &amp; checking your session...</span>
        </div>
      </div>
    )
  }

  // 3. Password recovery screen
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

  // 4. Unauthenticated routes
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

  // 5. Protected authenticated application screens
  return (
    <div className="pb-mobile-nav-safe min-h-[100dvh] bg-[#FFF9F0] sm:pb-12">
      <Navbar
        currentScreen={currentScreen}
        displayName={displayName}
        isLoggingOut={isLoggingOut}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
        {isOffline && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#F2C36B] bg-[#FFF3D1] px-4 py-3 text-xs font-semibold text-[#402D00]"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You are offline. Reconnect to sync expenses, budgets, and savings
              goals with Supabase. Ask Pip still works locally!
            </span>
          </div>
        )}

        {toast && (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="sticky top-20 z-20 mb-4 flex items-center justify-between gap-3 rounded-full border border-[#216B3F] bg-[#367E50] px-4 py-3 text-sm font-semibold text-white shadow-lg"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 text-white/80 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {currentScreen === 'dashboard' && (
          <DashboardScreen
            displayName={displayName}
            summary={summary}
            expenses={expenses}
            savingsGoals={savingsGoals}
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

        {currentScreen === 'activity' && (
          <ActivityScreen
            expenses={expenses}
            isLoadingData={isLoadingData}
            dataError={dataError}
            onRetryLoad={() => {
              if (activeUserId) void loadCloudData(activeUserId)
            }}
            onNavigate={handleNavigate}
            onRequestEdit={(expense) => setExpenseToEdit(expense)}
            onRequestDelete={(expense) => setExpenseToDelete(expense)}
          />
        )}

        {currentScreen === 'add-expense' && (
          <AddExpenseScreen
            recentCategory={recentCategory}
            onSaveExpense={handleAddExpense}
            onCancel={() => handleNavigate('dashboard')}
          />
        )}

        {currentScreen === 'ask-pip' && (
          <AskPipScreen
            expenses={expenses}
            monthlyBudget={monthlyBudget}
            hasSavedBudget={hasSavedBudget}
            savingsGoals={savingsGoals}
            threads={pipThreads}
            activeThreadId={pipActiveThreadId}
            messages={pipMessages}
            memory={pipMemory}
            savedPlans={pipSavedPlans}
            consent={pipConsent}
            onMessagesChange={handlePipMessagesChange}
            onCreateNewThread={handleCreateNewPipThread}
            onSelectThread={handleSelectPipThread}
            onDeleteThread={handleDeletePipThread}
            onConsentChange={handlePipConsentChange}
            onSavePlan={handleSavePipPlan}
            onDeletePlan={handleDeletePipPlan}
            onClearHistory={handleClearPipHistory}
            onApplyPlanToCloud={handleApplyPipPlanToCloud}
          />
        )}

        {currentScreen === 'budgets' && (
          <BudgetsScreen
            monthlyBudget={monthlyBudget}
            hasSavedBudget={hasSavedBudget}
            expenses={expenses}
            onSaveMonthlyBudget={handleSaveMonthlyBudgetOnly}
            onNavigate={handleNavigate}
          />
        )}

        {currentScreen === 'savings-goals' && (
          <SavingsGoalsScreen
            goals={savingsGoals}
            onCreateGoal={handleCreateGoal}
            onUpdateGoal={handleUpdateGoal}
            onDeleteGoal={handleDeleteGoal}
            onNavigate={handleNavigate}
          />
        )}

        {currentScreen === 'insights' && (
          <InsightsScreen
            summary={summary}
            expenses={expenses}
            hasSavedBudget={hasSavedBudget}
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
            pipConsent={pipConsent}
            pipMessageCount={pipMessages.length}
            pipSavedPlanCount={pipSavedPlans.length}
            onPipConsentChange={handlePipConsentChange}
            onClearPipHistory={handleClearPipHistory}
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
