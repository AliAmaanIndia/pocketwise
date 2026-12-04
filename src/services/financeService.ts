import { Category, Expense } from '../types'
import { supabase } from '../utils/supabase'

export interface CloudFinanceData {
  expenses: Expense[]
  monthlyBudget: number | null
  budgetMonth: string
  savingsGoal: number | null
  savingsGoalId: string | null
  savingsGoalTargetDate: string | null
  profileDisplayName: string | null
}

interface DbExpenseRow {
  id: string
  user_id: string
  amount: number | string
  category: Category
  note: string | null
  expense_date: string
  legacy_import_id: string | null
  created_at: string
}

interface DbBudgetRow {
  id: string
  user_id: string
  budget_month: string
  monthly_budget: number | string
}

interface DbSavingsGoalRow {
  id: string
  user_id: string
  goal_amount: number | string
  target_date: string | null
  updated_at: string
}

interface DbProfileRow {
  id: string
  display_name: string
}

export function getCurrentMonthStartISO(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}-01`
}

function mapExpenseRow(row: DbExpenseRow): Expense {
  return {
    id: row.id,
    amount: Number(row.amount),
    category: row.category,
    note: row.note ?? '',
    date: row.expense_date,
    legacyImportId: row.legacy_import_id ?? undefined,
    isDemo: false,
  }
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Check your .env.local variables.'
    )
  }
  return supabase
}

export async function fetchUserFinanceData(
  userId: string
): Promise<CloudFinanceData> {
  const client = requireClient()
  const budgetMonth = getCurrentMonthStartISO()

  const [expensesRes, budgetRes, goalRes, profileRes] = await Promise.all([
    client
      .from('expenses')
      .select(
        'id, user_id, amount, category, note, expense_date, legacy_import_id, created_at'
      )
      .eq('user_id', userId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false }),
    client
      .from('budgets')
      .select('id, user_id, budget_month, monthly_budget')
      .eq('user_id', userId)
      .eq('budget_month', budgetMonth)
      .maybeSingle(),
    client
      .from('savings_goals')
      .select('id, user_id, goal_amount, target_date, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from('profiles')
      .select('id, display_name')
      .eq('id', userId)
      .maybeSingle(),
  ])

  if (expensesRes.error) {
    throw new Error(`Failed to load expenses: ${expensesRes.error.message}`)
  }
  if (budgetRes.error) {
    throw new Error(`Failed to load monthly budget: ${budgetRes.error.message}`)
  }
  if (goalRes.error) {
    throw new Error(`Failed to load savings goal: ${goalRes.error.message}`)
  }
  // Profile fetch is non-fatal if trigger hasn't populated yet
  const profileRow = profileRes.error
    ? null
    : (profileRes.data as DbProfileRow | null)

  const expenseRows = (expensesRes.data ?? []) as DbExpenseRow[]
  const budgetRow = budgetRes.data as DbBudgetRow | null
  const goalRow = goalRes.data as DbSavingsGoalRow | null

  return {
    expenses: expenseRows.map(mapExpenseRow),
    monthlyBudget: budgetRow ? Number(budgetRow.monthly_budget) : null,
    budgetMonth,
    savingsGoal: goalRow ? Number(goalRow.goal_amount) : null,
    savingsGoalId: goalRow ? goalRow.id : null,
    savingsGoalTargetDate: goalRow ? goalRow.target_date : null,
    profileDisplayName: profileRow?.display_name ?? null,
  }
}

export async function createExpenseInCloud(
  userId: string,
  input: {
    amount: number
    category: Category
    note: string
    date: string
  }
): Promise<Expense> {
  const client = requireClient()
  const { data, error } = await client
    .from('expenses')
    .insert({
      user_id: userId,
      amount: input.amount,
      category: input.category,
      note: input.note.trim() ? input.note.trim() : null,
      expense_date: input.date,
    })
    .select(
      'id, user_id, amount, category, note, expense_date, legacy_import_id, created_at'
    )
    .single()

  if (error || !data) {
    throw new Error(error?.message || 'Could not save expense to Supabase.')
  }
  return mapExpenseRow(data as DbExpenseRow)
}

export async function updateExpenseInCloud(
  userId: string,
  expenseId: string,
  input: {
    amount: number
    category: Category
    note: string
    date: string
  }
): Promise<Expense> {
  const client = requireClient()
  const { data, error } = await client
    .from('expenses')
    .update({
      amount: input.amount,
      category: input.category,
      note: input.note.trim() ? input.note.trim() : null,
      expense_date: input.date,
    })
    .eq('id', expenseId)
    .eq('user_id', userId)
    .select(
      'id, user_id, amount, category, note, expense_date, legacy_import_id, created_at'
    )
    .single()

  if (error || !data) {
    throw new Error(error?.message || 'Could not update expense in Supabase.')
  }
  return mapExpenseRow(data as DbExpenseRow)
}

export async function deleteExpenseInCloud(
  userId: string,
  expenseId: string
): Promise<void> {
  const client = requireClient()
  const { error } = await client
    .from('expenses')
    .delete()
    .eq('id', expenseId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Could not delete expense from Supabase.')
  }
}

export async function saveBudgetAndGoalInCloud(
  userId: string,
  input: {
    monthlyBudget: number
    savingsGoal: number
    existingSavingsGoalId: string | null
    budgetMonth?: string
  }
): Promise<{
  monthlyBudget: number
  savingsGoal: number
  savingsGoalId: string
}> {
  const client = requireClient()
  const monthStart = input.budgetMonth ?? getCurrentMonthStartISO()

  const budgetPromise = client
    .from('budgets')
    .upsert(
      {
        user_id: userId,
        budget_month: monthStart,
        monthly_budget: input.monthlyBudget,
      },
      { onConflict: 'user_id,budget_month' }
    )
    .select('monthly_budget')
    .single()

  const goalPromise = input.existingSavingsGoalId
    ? client
        .from('savings_goals')
        .update({ goal_amount: input.savingsGoal })
        .eq('id', input.existingSavingsGoalId)
        .eq('user_id', userId)
        .select('id, goal_amount')
        .single()
    : client
        .from('savings_goals')
        .insert({
          user_id: userId,
          goal_amount: input.savingsGoal,
        })
        .select('id, goal_amount')
        .single()

  const [budgetRes, goalRes] = await Promise.all([budgetPromise, goalPromise])

  if (budgetRes.error || !budgetRes.data) {
    throw new Error(
      budgetRes.error?.message || 'Could not save monthly budget.'
    )
  }
  if (goalRes.error || !goalRes.data) {
    throw new Error(goalRes.error?.message || 'Could not save savings goal.')
  }

  return {
    monthlyBudget: Number(budgetRes.data.monthly_budget),
    savingsGoal: Number(goalRes.data.goal_amount),
    savingsGoalId: String(goalRes.data.id),
  }
}

export async function syncProfileDisplayName(
  userId: string,
  displayName: string
): Promise<void> {
  const client = requireClient()
  const trimmed = displayName.trim().slice(0, 50)
  if (!trimmed) return
  const { error } = await client
    .from('profiles')
    .upsert({ id: userId, display_name: trimmed }, { onConflict: 'id' })
  if (error) {
    throw new Error(error.message)
  }
}

export interface LocalImportResult {
  importedExpenses: Expense[]
  skippedCount: number
  budgetImported: boolean
}

export async function importLocalRecordsToCloud(
  userId: string,
  input: {
    expenses: Expense[]
    existingLegacyIds: Set<string>
    importBudgetAndGoal: boolean
    monthlyBudget: number
    savingsGoal: number
    existingSavingsGoalId: string | null
  }
): Promise<LocalImportResult> {
  const client = requireClient()

  // Query live DB legacy_import_id values first for authoritative duplicate prevention
  const { data: existingRows, error: lookupError } = await client
    .from('expenses')
    .select('legacy_import_id')
    .eq('user_id', userId)
    .not('legacy_import_id', 'is', null)

  if (lookupError) {
    throw new Error(`Could not check existing imports: ${lookupError.message}`)
  }

  const dbLegacyIds = new Set<string>(input.existingLegacyIds)
  for (const row of (existingRows ?? []) as { legacy_import_id: string | null }[]) {
    if (row.legacy_import_id) {
      dbLegacyIds.add(row.legacy_import_id)
    }
  }

  // Deduplicate both against DB and within the incoming batch
  const seenInBatch = new Set<string>()
  const freshExpenses: Expense[] = []
  for (const exp of input.expenses) {
    if (dbLegacyIds.has(exp.id) || seenInBatch.has(exp.id)) {
      continue
    }
    seenInBatch.add(exp.id)
    freshExpenses.push(exp)
  }

  const skippedCount = input.expenses.length - freshExpenses.length
  const importedExpenses: Expense[] = []

  if (freshExpenses.length > 0) {
    const payload = freshExpenses.map((exp) => ({
      user_id: userId,
      amount: Math.round(exp.amount * 100) / 100,
      category: exp.category,
      note: exp.note.trim() ? exp.note.trim().slice(0, 80) : null,
      expense_date: exp.date,
      legacy_import_id: exp.id,
    }))

    const { data, error } = await client
      .from('expenses')
      .insert(payload)
      .select(
        'id, user_id, amount, category, note, expense_date, legacy_import_id, created_at'
      )

    if (error) {
      // Handle concurrent duplicate-key race gracefully row-by-row
      if (error.code === '23505') {
        for (const item of payload) {
          const singleRes = await client
            .from('expenses')
            .insert(item)
            .select(
              'id, user_id, amount, category, note, expense_date, legacy_import_id, created_at'
            )
            .single()
          if (singleRes.error) {
            if (singleRes.error.code === '23505') {
              continue
            }
            throw new Error(`Could not import expense: ${singleRes.error.message}`)
          }
          if (singleRes.data) {
            importedExpenses.push(mapExpenseRow(singleRes.data as DbExpenseRow))
          }
        }
      } else {
        throw new Error(`Could not import expenses: ${error.message}`)
      }
    } else if (data) {
      for (const row of data as DbExpenseRow[]) {
        importedExpenses.push(mapExpenseRow(row))
      }
    }
  }

  let budgetImported = false
  if (input.importBudgetAndGoal && input.monthlyBudget > 0) {
    await saveBudgetAndGoalInCloud(userId, {
      monthlyBudget: input.monthlyBudget,
      savingsGoal: Math.max(0, input.savingsGoal),
      existingSavingsGoalId: input.existingSavingsGoalId,
    })
    budgetImported = true
  }

  return {
    importedExpenses,
    skippedCount,
    budgetImported,
  }
}
