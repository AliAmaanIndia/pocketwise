import { FormEvent, useState } from 'react'
import {
  ArrowLeft,
  Calendar,
  Check,
  Info,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { PipCharacter } from '../components/pip/PipCharacter'
import {
  PlayButton,
  PlayCard,
  PlayEmptyState,
  PlayProgressBar,
} from '../components/ui/PlayUI'
import {
  calculateSavingsGoalProgress,
  validateMonetaryAmount,
} from '../engine/financialEngine'
import { SavingsGoalItem, Screen } from '../types'
import { formatDate, formatINR } from '../utils/format'

interface SavingsGoalsScreenProps {
  goals: SavingsGoalItem[]
  onCreateGoal: (input: {
    title: string
    targetAmount: number
    savedAmount: number
    targetDate: string | null
  }) => Promise<void>
  onUpdateGoal: (
    goalId: string,
    input: {
      title: string
      targetAmount: number
      savedAmount: number
      targetDate: string | null
    }
  ) => Promise<void>
  onDeleteGoal: (goalId: string) => Promise<void>
  onNavigate: (screen: Screen) => void
}

export function SavingsGoalsScreen({
  goals,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
  onNavigate,
}: SavingsGoalsScreenProps) {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<SavingsGoalItem | null>(null)
  const [title, setTitle] = useState('')
  const [targetInput, setTargetInput] = useState('')
  const [savedInput, setSavedInput] = useState('0')
  const [targetDate, setTargetDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyGoalId, setBusyGoalId] = useState<string | null>(null)

  const anyCompleted = goals.some(
    (g) => calculateSavingsGoalProgress(g.targetAmount, g.savedAmount).status === 'completed'
  )

  const openCreateForm = () => {
    setEditingGoal(null)
    setTitle('')
    setTargetInput('')
    setSavedInput('0')
    setTargetDate('')
    setError(null)
    setIsFormOpen(true)
  }

  const openEditForm = (goal: SavingsGoalItem) => {
    setEditingGoal(goal)
    setTitle(goal.title)
    setTargetInput(String(goal.targetAmount))
    setSavedInput(String(goal.savedAmount))
    setTargetDate(goal.targetDate ?? '')
    setError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    const cleanTitle = title.trim()
    if (cleanTitle.length < 2) {
      setError('Please give your goal a short name (at least 2 characters).')
      return
    }

    const targetCheck = validateMonetaryAmount(targetInput, {
      allowZero: false,
      max: 10_000_000,
      fieldLabel: 'Target amount',
    })
    if (!targetCheck.valid || targetCheck.amount === null) {
      setError(targetCheck.error ?? 'Please enter a valid target amount.')
      return
    }

    const savedCheck = validateMonetaryAmount(savedInput || '0', {
      allowZero: true,
      max: 10_000_000,
      fieldLabel: 'Tracked saved amount',
    })
    if (!savedCheck.valid || savedCheck.amount === null) {
      setError(savedCheck.error ?? 'Please enter a valid saved amount.')
      return
    }

    setError(null)
    setIsSaving(true)
    try {
      const payload = {
        title: cleanTitle,
        targetAmount: targetCheck.amount,
        savedAmount: savedCheck.amount,
        targetDate: targetDate.trim() || null,
      }
      if (editingGoal) {
        await onUpdateGoal(editingGoal.id, payload)
      } else {
        await onCreateGoal(payload)
      }
      setIsFormOpen(false)
      setEditingGoal(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save savings goal.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleQuickAddProgress = async (goal: SavingsGoalItem, delta: number) => {
    if (busyGoalId) return
    setBusyGoalId(goal.id)
    try {
      await onUpdateGoal(goal.id, {
        title: goal.title,
        targetAmount: goal.targetAmount,
        savedAmount: Math.round((goal.savedAmount + delta) * 100) / 100,
        targetDate: goal.targetDate,
      })
    } finally {
      setBusyGoalId(null)
    }
  }

  const handleConfirmDelete = async (goalId: string) => {
    if (busyGoalId) return
    setBusyGoalId(goalId)
    try {
      await onDeleteGoal(goalId)
      setConfirmDeleteId(null)
    } finally {
      setBusyGoalId(null)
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
          Savings Goals
        </h1>
        <PlayButton
          size="sm"
          icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
          onClick={openCreateForm}
        >
          New Goal
        </PlayButton>
      </div>

      {/* Hero with Pip */}
      <PlayCard tone="sky" className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-bold text-[#11324F]">
              {anyCompleted
                ? 'You reached a savings goal!'
                : goals.length > 0
                  ? `${goals.length} active savings ${goals.length === 1 ? 'goal' : 'goals'}`
                  : 'Give your savings a friendly name'}
            </h2>
            <p className="mt-1 text-sm text-[#11324F]/85">
              {anyCompleted
                ? 'Pip is cheering for you — steady habits really add up.'
                : 'Track targets for books, gadgets, trips, or an emergency cushion.'}
            </p>
          </div>
          <PipCharacter
            expression={
              anyCompleted ? 'celebrating' : goals.length > 0 ? 'encouraging' : 'curious'
            }
            size="sm"
          />
        </div>
      </PlayCard>

      {/* Honest Tracking Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#D0E8D8] bg-[#F6F0E7] px-4 py-3 text-xs text-[#4D6357]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#367E50]" aria-hidden="true" />
        <span>
          <strong>Personal tracker only:</strong> PocketWise does not hold,
          lock, or transfer real money. Goal targets and dates sync to Supabase;
          tracked progress &amp; names stay privately organized on your device.
        </span>
      </div>

      {/* Create / Edit Goal Form */}
      {isFormOpen && (
        <PlayCard tone="white" className="border-[#367E50] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#263B30]">
              {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
            </h2>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              aria-label="Close goal form"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF2EB] text-[#4D6357]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label
                htmlFor="goal-title-input"
                className="block text-xs font-semibold text-[#263B30]"
              >
                Goal Name
              </label>
              <input
                id="goal-title-input"
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setError(null)
                }}
                placeholder="e.g., New Headphones, Emergency Cushion"
                className="mt-1 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-4 py-2.5 text-sm text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="goal-target-input"
                  className="block text-xs font-semibold text-[#263B30]"
                >
                  Target Amount (₹)
                </label>
                <input
                  id="goal-target-input"
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  value={targetInput}
                  onChange={(e) => {
                    setTargetInput(e.target.value)
                    setError(null)
                  }}
                  placeholder="2500"
                  className="mt-1 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-4 py-2.5 font-display text-sm font-bold tabular-nums text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="goal-saved-input"
                  className="block text-xs font-semibold text-[#263B30]"
                >
                  Tracked Saved So Far (₹)
                </label>
                <input
                  id="goal-saved-input"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={savedInput}
                  onChange={(e) => {
                    setSavedInput(e.target.value)
                    setError(null)
                  }}
                  placeholder="0"
                  className="mt-1 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-4 py-2.5 font-display text-sm font-bold tabular-nums text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="goal-date-input"
                className="block text-xs font-semibold text-[#263B30]"
              >
                Target Date (optional)
              </label>
              <input
                id="goal-date-input"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 w-full rounded-2xl border-[1.5px] border-[#D0E8D8] bg-[#FFF9F0] px-4 py-2.5 text-sm text-[#263B30] focus:border-[#367E50] focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] px-3.5 py-2 text-xs font-semibold text-[#BA1A1A]"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <PlayButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </PlayButton>
              <PlayButton
                type="submit"
                size="sm"
                loading={isSaving}
                icon={<Check className="h-4 w-4" aria-hidden="true" />}
              >
                {editingGoal ? 'Update Goal' : 'Save Goal'}
              </PlayButton>
            </div>
          </form>
        </PlayCard>
      )}

      {/* Goals List */}
      {goals.length === 0 ? (
        <PlayEmptyState
          expression="curious"
          title="No savings goals yet"
          description="Create your first personal savings target and track small weekly wins at your own pace."
          action={
            <PlayButton
              icon={<Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
              onClick={openCreateForm}
            >
              Create First Goal
            </PlayButton>
          }
        />
      ) : (
        <div className="space-y-3.5">
          {goals.map((goal) => {
            const prog = calculateSavingsGoalProgress(
              goal.targetAmount,
              goal.savedAmount
            )
            const isCompleted = prog.status === 'completed'
            const isBusy = busyGoalId === goal.id

            return (
              <PlayCard
                key={goal.id}
                tone={isCompleted ? 'mint' : 'white'}
                className="p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        isCompleted
                          ? 'bg-white/80 text-[#07381E]'
                          : 'bg-[#A8C6EA]/60 text-[#11324F]'
                      }`}
                    >
                      <PiggyBank className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#263B30]">
                          {goal.title}
                        </h3>
                        {isCompleted && (
                          <span className="rounded-full bg-[#367E50] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                            Reached
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#4D6357] tabular-nums">
                        {isCompleted
                          ? `Target ${formatINR(prog.targetAmount)} completed!`
                          : `${formatINR(prog.remainingAmount)} remaining`}
                      </p>
                      {goal.targetDate && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#4D6357]">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          Target date: {formatDate(goal.targetDate)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(goal)}
                      disabled={isBusy}
                      aria-label={`Edit ${goal.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/75 text-[#4D6357] hover:bg-white hover:text-[#263B30]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(goal.id)}
                      disabled={isBusy}
                      aria-label={`Delete ${goal.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/75 text-[#4D6357] hover:bg-[#FFF0EE] hover:text-[#BA1A1A]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <PlayProgressBar
                    percent={prog.percentComplete}
                    tone={isCompleted ? 'primary' : 'lavender'}
                    label={`${goal.title} progress`}
                  />
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums text-[#263B30]">
                    <span>Tracked: {formatINR(prog.savedAmount)}</span>
                    <span>
                      Target: {formatINR(prog.targetAmount)} (
                      {prog.percentComplete.toFixed(0)}%)
                    </span>
                  </div>
                </div>

                {/* Quick Progress Buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleQuickAddProgress(goal, 100)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#D0E8D8] bg-white px-3.5 py-1 text-xs font-bold tabular-nums text-[#263B30] hover:bg-[#EEF2EB] disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      '+₹100 saved'
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleQuickAddProgress(goal, 500)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#D0E8D8] bg-white px-3.5 py-1 text-xs font-bold tabular-nums text-[#263B30] hover:bg-[#EEF2EB] disabled:opacity-50"
                  >
                    +₹500 saved
                  </button>
                </div>

                {/* Inline Delete Confirmation */}
                {confirmDeleteId === goal.id && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] p-3 text-xs text-[#BA1A1A]">
                    <span className="font-semibold">
                      Remove "{goal.title}" from Supabase?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-full bg-white px-3 py-1 font-semibold text-[#263B30]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmDelete(goal.id)}
                        className="rounded-full bg-[#BA1A1A] px-3 py-1 font-semibold text-white"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                )}
              </PlayCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
