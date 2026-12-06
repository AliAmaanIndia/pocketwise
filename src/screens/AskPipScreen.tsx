import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  HeartHandshake,
  History,
  Loader2,
  Lock,
  MessageSquarePlus,
  PieChart,
  PiggyBank,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import { ConversationMemoryState } from '../ai/conversationMemory'
import { PipConversationThread } from '../ai/conversationStore'
import { askPip, getAllPipProviderStatuses } from '../ai/pipOrchestrator'
import { buildPrivacyFilteredContext } from '../ai/privacyContext'
import { resetAndroidConversation } from '../ai/providers/androidLocalProvider'
import {
  PipMessage,
  PipPrivacyConsent,
  PipProposedPlanBlock,
  PipProviderStatus,
  PipResponseBlock,
  PipSavedPlan,
  PipSpendSaveSliderBlock,
  PipStarterId,
} from '../ai/types'
import { ModelManagerCard } from '../components/pip/ModelManagerCard'
import { PipCharacter } from '../components/pip/PipCharacter'
import { PlayButton, PlayCard, PlayProgressBar } from '../components/ui/PlayUI'
import { calculateSpendSaveSplit } from '../engine/financialEngine'
import { Expense, SavingsGoalItem } from '../types'
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthPrefix,
} from '../utils/format'

interface AskPipScreenProps {
  expenses: Expense[]
  monthlyBudget: number
  hasSavedBudget: boolean
  savingsGoals: SavingsGoalItem[]
  threads: PipConversationThread[]
  activeThreadId: string
  messages: PipMessage[]
  memory: ConversationMemoryState
  savedPlans: PipSavedPlan[]
  consent: PipPrivacyConsent
  onMessagesChange: (next: PipMessage[], memory?: ConversationMemoryState) => void
  onCreateNewThread: () => void
  onSelectThread: (threadId: string) => void
  onDeleteThread: (threadId: string) => void
  onConsentChange: (next: PipPrivacyConsent) => void
  onSavePlan: (plan: PipSavedPlan) => void
  onDeletePlan: (planId: string) => void
  onClearHistory: () => void
  onApplyPlanToCloud: (plan: {
    kind: 'monthly_budget' | 'savings_goal'
    monthlyBudget?: number
    savingsGoal?: number
  }) => Promise<void>
}

const STARTERS: {
  id: PipStarterId
  title: string
  subtitle: string
  prompt: string
  tone: string
  icon: typeof ShoppingBag
}[] = [
  {
    id: 'split',
    title: 'Spend or save?',
    subtitle: 'Friends outing + savings',
    prompt:
      'I have 500 rupees and my friends are asking me to go out, but I also want to save.',
    tone: 'bg-[#DCD0FF] border-[#C5B3FF] text-[#1E1539]',
    icon: Scale,
  },
  {
    id: 'afford',
    title: 'Can I afford it?',
    subtitle: 'Check before buying',
    prompt: 'Can I afford a purchase right now?',
    tone: 'bg-[#B9EBC5] border-[#9ADCA9] text-[#07381E]',
    icon: ShoppingBag,
  },
  {
    id: 'goal',
    title: 'Reach my savings goal',
    subtitle: 'Weekly or monthly pace',
    prompt: 'Help me plan my savings goal',
    tone: 'bg-[#A8C6EA] border-[#8EB2DE] text-[#11324F]',
    icon: PiggyBank,
  },
  {
    id: 'spending',
    title: 'Understand my spending',
    subtitle: 'Calm monthly review',
    prompt: 'Help me understand my spending this month',
    tone: 'bg-[#FFD98E] border-[#F2C36B] text-[#402D00]',
    icon: PieChart,
  },
  {
    id: 'budget',
    title: 'Build a budget',
    subtitle: 'Balanced 50/30/20 guide',
    prompt: 'Help me build a monthly budget',
    tone: 'bg-[#FFB8A9] border-[#F59C89] text-[#350F08]',
    icon: SlidersHorizontal,
  },
  {
    id: 'talk',
    title: 'Hinglish / Just talk',
    subtitle: 'Ask in Hindi or English',
    prompt: 'Mere paas 500 rupaye hain, dosto ke saath jaana hai aur bachana bhi hai.',
    tone: 'bg-[#F6F0E7] border-[#E7E2D9] text-[#263B30]',
    icon: HeartHandshake,
  },
]

function InteractiveSpendSaveSlider({
  block,
  onSaveDraft,
}: {
  block: PipSpendSaveSliderBlock
  onSaveDraft: (plan: PipSavedPlan) => void
}) {
  const [spendPercent, setSpendPercent] = useState(block.initialSpendPercent)
  const [savedFlag, setSavedFlag] = useState(false)

  const split = useMemo(
    () =>
      calculateSpendSaveSplit({
        availableAmount: block.availableAmount,
        essentialsAmount: block.essentialsAmount,
        spendPercent,
      }),
    [block.availableAmount, block.essentialsAmount, spendPercent]
  )

  return (
    <div className="rounded-3xl border-[1.5px] border-[#C5B3FF] bg-[#FFF9F0] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-[#263B30]">
          {block.title}
        </h3>
        <span className="rounded-full bg-[#DCD0FF] px-2.5 py-0.5 font-display text-[11px] font-bold tabular-nums text-[#1E1539]">
          Total: {formatINR(split.conservedTotal)}
        </span>
      </div>

      {/* Visual Proportional Comparison Bar */}
      <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[#E7E2D9]">
        {split.availableAmount > 0 && (
          <>
            <div
              className="h-full bg-[#4B82C3]"
              style={{
                width: `${(split.essentialsAmount / split.availableAmount) * 100}%`,
              }}
              title={`Essentials: ${formatINR(split.essentialsAmount)}`}
            />
            <div
              className="h-full bg-[#E59A1A]"
              style={{
                width: `${(split.spendAmount / split.availableAmount) * 100}%`,
              }}
              title={`Spend: ${formatINR(split.spendAmount)}`}
            />
            <div
              className="h-full bg-[#367E50]"
              style={{
                width: `${(split.saveAmount / split.availableAmount) * 100}%`,
              }}
              title={`Save: ${formatINR(split.saveAmount)}`}
            />
          </>
        )}
      </div>

      {/* 3 Conserved Buckets */}
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-[#8EB2DE] bg-[#A8C6EA]/45 p-2.5">
          <span className="block text-[10px] font-semibold uppercase text-[#11324F]/80">
            Essentials
          </span>
          <span className="mt-0.5 block font-display text-base font-bold tabular-nums text-[#11324F]">
            {formatINR(split.essentialsAmount)}
          </span>
        </div>
        <div className="rounded-2xl border border-[#F2C36B] bg-[#FFD98E]/60 p-2.5">
          <span className="block text-[10px] font-semibold uppercase text-[#402D00]/80">
            Spend ({split.spendPercent}%)
          </span>
          <span className="mt-0.5 block font-display text-base font-bold tabular-nums text-[#402D00]">
            {formatINR(split.spendAmount)}
          </span>
        </div>
        <div className="rounded-2xl border border-[#9ADCA9] bg-[#B9EBC5]/75 p-2.5">
          <span className="block text-[10px] font-semibold uppercase text-[#07381E]/80">
            Save ({split.savePercent}%)
          </span>
          <span className="mt-0.5 block font-display text-base font-bold tabular-nums text-[#07381E]">
            {formatINR(split.saveAmount)}
          </span>
        </div>
      </div>

      {/* Slider */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#4D6357]">
          <span>More Saving</span>
          <span className="tabular-nums text-[#263B30]">
            {split.spendPercent}% Spend · {split.savePercent}% Save
          </span>
          <span>More Spending</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={spendPercent}
          onChange={(e) => {
            setSpendPercent(Number(e.target.value))
            setSavedFlag(false)
          }}
          aria-label="Adjust spend versus save percentage"
          className="play-slider"
        />
      </div>

      {/* Preset Chips & Save Split Draft */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[25, 40, 50, 60].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => {
                setSpendPercent(pct)
                setSavedFlag(false)
              }}
              className={`min-h-[32px] rounded-full px-2.5 py-1 text-[11px] font-bold ${
                spendPercent === pct
                  ? 'bg-[#367E50] text-white'
                  : 'border border-[#D0E8D8] bg-white text-[#263B30]'
              }`}
            >
              {pct}/{100 - pct}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onSaveDraft({
              id: `split-${Date.now()}`,
              kind: 'spend_save_split',
              title: `Split ${formatINR(split.availableAmount)} (${split.spendPercent}/${split.savePercent})`,
              summary: `Essentials ${formatINR(split.essentialsAmount)} · Spend ${formatINR(split.spendAmount)} · Save ${formatINR(split.saveAmount)}`,
              essentialsAmount: split.essentialsAmount,
              spendAmount: split.spendAmount,
              saveAmount: split.saveAmount,
              savedAt: Date.now(),
              appliedToCloud: false,
            })
            setSavedFlag(true)
          }}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#367E50] px-3.5 py-1 text-xs font-bold text-white"
        >
          {savedFlag ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {savedFlag ? 'Draft Saved' : 'Save Split'}
        </button>
      </div>
    </div>
  )
}

function ProposedPlanCard({
  block,
  onSaveDraft,
  onApplyToCloud,
}: {
  block: PipProposedPlanBlock
  onSaveDraft: (plan: PipSavedPlan) => void
  onApplyToCloud: (plan: {
    kind: 'monthly_budget' | 'savings_goal'
    monthlyBudget?: number
    savingsGoal?: number
  }) => Promise<void>
}) {
  const [confirming, setConfirming] = useState(false)
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [saved, setSaved] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)

  const handleApply = async () => {
    if (applying || block.kind === 'spend_save_split') return
    setApplyError(null)
    setApplying(true)
    try {
      await onApplyToCloud({
        kind: block.kind,
        monthlyBudget: block.monthlyBudget,
        savingsGoal: block.savingsGoal,
      })
      setApplied(true)
      setConfirming(false)
    } catch (err) {
      setApplyError(
        err instanceof Error ? err.message : 'Could not apply plan to Supabase.'
      )
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="rounded-3xl border-[1.5px] border-[#9ADCA9] bg-[#EEF9F1] p-4">
      <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#367E50]">
        Proposed Plan (Draft Only)
      </span>
      <h3 className="mt-1 font-display text-sm font-bold text-[#07381E]">
        {block.title}
      </h3>
      <p className="mt-0.5 text-xs leading-relaxed text-[#07381E]/85">
        {block.summary}
      </p>

      {applyError && (
        <p role="alert" className="mt-2 text-xs font-semibold text-[#BA1A1A]">
          {applyError}
        </p>
      )}

      {confirming ? (
        <div className="mt-3 rounded-2xl border border-[#367E50] bg-white p-3 text-xs text-[#263B30]">
          <p className="font-semibold">
            Confirm updating your live Supabase{' '}
            {block.kind === 'monthly_budget'
              ? 'monthly budget & savings target'
              : 'savings goal'}
            ?
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <PlayButton
              size="sm"
              loading={applying}
              onClick={() => void handleApply()}
            >
              Yes, Apply to Account
            </PlayButton>
            <button
              type="button"
              disabled={applying}
              onClick={() => setConfirming(false)}
              className="min-h-[36px] rounded-full border border-[#D0E8D8] px-3.5 py-1 font-semibold text-[#4D6357]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onSaveDraft({
                id: block.planId,
                kind: block.kind,
                title: block.title,
                summary: block.summary,
                monthlyBudget: block.monthlyBudget,
                savingsGoal: block.savingsGoal,
                spendAmount: block.spendAmount,
                saveAmount: block.saveAmount,
                essentialsAmount: block.essentialsAmount,
                savedAt: Date.now(),
                appliedToCloud: applied,
              })
              setSaved(true)
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#9ADCA9] bg-white px-3.5 py-1.5 text-xs font-bold text-[#07381E] hover:bg-[#FFF9F0]"
          >
            {saved ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {saved ? 'Saved in Drafts' : 'Save Draft'}
          </button>

          {block.canApplyToCloud && !applied && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="play-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-bold"
            >
              Apply to My Account
            </button>
          )}
          {applied && (
            <span className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#367E50] px-3.5 py-1.5 text-xs font-bold text-white">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Applied to Supabase
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export function AskPipScreen({
  expenses,
  monthlyBudget,
  hasSavedBudget,
  savingsGoals,
  threads,
  activeThreadId,
  messages,
  memory,
  savedPlans,
  consent,
  onMessagesChange,
  onCreateNewThread,
  onSelectThread,
  onDeleteThread,
  onConsentChange,
  onSavePlan,
  onDeletePlan,
  onClearHistory,
  onApplyPlanToCloud,
}: AskPipScreenProps) {
  const [inputText, setInputText] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null)
  const [openDrawer, setOpenDrawer] = useState<
    null | 'privacy' | 'models' | 'history' | 'drafts'
  >(null)
  const [providerStatuses, setProviderStatuses] = useState<PipProviderStatus[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null)

  const refreshProviders = useCallback(() => {
    void getAllPipProviderStatuses().then(setProviderStatuses)
  }, [])

  useEffect(() => {
    refreshProviders()
  }, [refreshProviders])

  const sharedCount =
    Number(consent.shareMonthlySummary) +
    Number(consent.shareBudgetSummary) +
    Number(consent.shareSelectedSavingsGoal)

  const liveAndroidProvider = providerStatuses.find(
    (p) => p.id === 'android_on_device' && p.available
  )
  const activeEngineLabel =
    liveAndroidProvider?.label ?? 'Guided Financial Assistant (Deterministic)'
  const isGenerativeLive = Boolean(liveAndroidProvider)

  const currentMonth = getCurrentMonthPrefix()
  const reportingMonthLabel = formatMonthLabel(currentMonth)

  const sharedContext = useMemo(() => {
    const primaryGoal = savingsGoals[0]
    return buildPrivacyFilteredContext({
      consent,
      expenses,
      reportingMonthPrefix: currentMonth,
      reportingMonthLabel,
      monthlyBudget,
      hasSavedBudget,
      selectedGoal: primaryGoal
        ? {
            title: primaryGoal.title,
            targetAmount: primaryGoal.targetAmount,
            savedAmount: primaryGoal.savedAmount,
            targetDate: primaryGoal.targetDate,
          }
        : null,
    })
  }, [
    consent,
    expenses,
    currentMonth,
    reportingMonthLabel,
    monthlyBudget,
    hasSavedBudget,
    savingsGoals,
  ])

  const memoryChips = useMemo(() => {
    const chips: string[] = []
    if (memory.availableFunds !== null) {
      chips.push(`Available: ${formatINR(memory.availableFunds)}`)
    }
    if (memory.upcomingEssentials !== null) {
      chips.push(
        `Essentials: ${formatINR(memory.upcomingEssentials)}${
          memory.essentialLabel && memory.essentialLabel !== 'none'
            ? ` (${memory.essentialLabel})`
            : ''
        }`
      )
    }
    if (memory.purchasePrice !== null) {
      chips.push(`Purchase: ${formatINR(memory.purchasePrice)}`)
    }
    if (memory.savingsTarget !== null) {
      chips.push(`Goal: ${formatINR(memory.savingsTarget)}`)
    }
    if (memory.monthlyBudgetMentioned !== null) {
      chips.push(`Budget plan: ${formatINR(memory.monthlyBudgetMentioned)}`)
    }
    return chips
  }, [memory])

  const sendToPip = async (
    text: string,
    starterId?: PipStarterId,
    options: { replaceLastPip?: boolean } = {}
  ) => {
    const trimmed = text.trim()
    if (!trimmed || isThinking) return

    let baseHistory = messages
    if (options.replaceLastPip) {
      // Remove trailing Pip reply before regenerating
      baseHistory =
        messages.length > 0 && messages[messages.length - 1].role === 'pip'
          ? messages.slice(0, -1)
          : messages
    } else {
      const userMsg: PipMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        timestamp: Date.now(),
        text: trimmed,
        starterId,
      }
      baseHistory = [...messages, userMsg]
    }

    onMessagesChange(baseHistory, memory)
    if (!options.replaceLastPip) setInputText('')
    setStreamingText('')
    setIsThinking(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await askPip(
        {
          userMessage: trimmed,
          starterId,
          history: baseHistory,
          memory,
          sharedContext,
        },
        {
          preferredProvider: 'auto',
          signal: controller.signal,
          onToken: (partial) => setStreamingText(partial),
        }
      )

      const pipMsg: PipMessage = {
        id: `p-${Date.now()}`,
        role: 'pip',
        timestamp: Date.now(),
        response,
      }
      onMessagesChange([...baseHistory, pipMsg], response.updatedMemory ?? memory)
      window.requestAnimationFrame(() => {
        bottomAnchorRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      const errMsg: PipMessage = {
        id: `p-err-${Date.now()}`,
        role: 'pip',
        timestamp: Date.now(),
        response: {
          expression: 'thinking',
          providerLabel: 'Guided Financial Assistant (Deterministic)',
          honestKind: 'deterministic_guided',
          blocks: [
            {
              type: 'text',
              content:
                'Something went wrong while preparing that reply. Please try again.',
            },
          ],
        },
      }
      onMessagesChange([...baseHistory, errMsg], memory)
    } finally {
      abortRef.current = null
      setStreamingText('')
      setIsThinking(false)
    }
  }

  const handleRegenerateLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user' && m.text)
    if (!lastUser?.text) return
    void sendToPip(lastUser.text, lastUser.starterId, { replaceLastPip: true })
  }

  const handleCopyMessage = async (msg: PipMessage) => {
    if (!msg.response) return
    const text = msg.response.blocks
      .map((b) => {
        if (b.type === 'text') return b.content
        if (b.type === 'clarifying_question') return b.question
        if (b.type === 'calculation_result') return `${b.title}: ${b.summary}`
        if (b.type === 'proposed_plan') return `${b.title} — ${b.summary}`
        return ''
      })
      .filter(Boolean)
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMsgId(msg.id)
      window.setTimeout(() => setCopiedMsgId(null), 2000)
    } catch {
      // Clipboard API unavailable in restricted webview
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendToPip(inputText)
  }

  const handleCancelGeneration = () => {
    abortRef.current?.abort()
    setIsThinking(false)
    setStreamingText('')
  }

  const toggleDrawer = (panel: 'privacy' | 'models' | 'history' | 'drafts') => {
    setOpenDrawer((prev) => (prev === panel ? null : panel))
  }

  const renderBlock = (block: PipResponseBlock, key: string) => {
    switch (block.type) {
      case 'text':
        return (
          <p key={key} className="whitespace-pre-line text-sm leading-relaxed text-[#263B30]">
            {block.content}
          </p>
        )

      case 'clarifying_question':
        return (
          <div
            key={key}
            className="rounded-2xl border border-[#D0E8D8] bg-[#FFF9F0] p-3.5"
          >
            <p className="font-display text-sm font-semibold text-[#263B30]">
              {block.question}
            </p>
            {block.hint && (
              <p className="mt-1 text-xs text-[#4D6357]">{block.hint}</p>
            )}
          </div>
        )

      case 'single_choice':
        return (
          <div key={key} className="space-y-2">
            <p className="text-xs font-semibold text-[#4D6357]">{block.prompt}</p>
            <div className="flex flex-wrap gap-2">
              {block.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void sendToPip(opt.value)}
                  className="min-h-[38px] rounded-full border-[1.5px] border-[#C5B3FF] bg-[#DCD0FF]/55 px-3.5 py-1.5 text-xs font-bold text-[#1E1539] hover:bg-[#DCD0FF]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )

      case 'monetary_comparison':
        return (
          <div
            key={key}
            className="rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-3.5"
          >
            <h3 className="font-display text-xs font-bold uppercase tracking-wide text-[#4D6357]">
              {block.title}
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {block.items.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[#E3EBDF] bg-white p-3 text-left"
                >
                  <span className="block text-[11px] font-bold text-[#4D6357]">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block font-display text-base font-bold tabular-nums text-[#263B30]">
                    {formatINR(item.amount)}
                  </span>
                  {item.note && (
                    <p className="mt-1 text-[11px] leading-snug text-[#4D6357]">
                      {item.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )

      case 'spend_save_slider':
        return (
          <InteractiveSpendSaveSlider
            key={key}
            block={block}
            onSaveDraft={onSavePlan}
          />
        )

      case 'budget_breakdown':
        return (
          <div
            key={key}
            className="rounded-3xl border border-[#E3EBDF] bg-[#FFF9F0] p-4"
          >
            <h3 className="font-display text-sm font-bold text-[#263B30]">
              {block.title}
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#A8C6EA]/55 p-2.5 text-[#11324F]">
                <span className="block text-[10px] font-bold">
                  Essentials ({block.essentialsPercent}%)
                </span>
                <span className="font-display text-sm font-bold tabular-nums">
                  {formatINR(block.essentialsAmount)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#FFD98E]/65 p-2.5 text-[#402D00]">
                <span className="block text-[10px] font-bold">
                  Fun ({block.wantsPercent}%)
                </span>
                <span className="font-display text-sm font-bold tabular-nums">
                  {formatINR(block.wantsAmount)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#B9EBC5]/75 p-2.5 text-[#07381E]">
                <span className="block text-[10px] font-bold">
                  Savings ({block.savingsPercent}%)
                </span>
                <span className="font-display text-sm font-bold tabular-nums">
                  {formatINR(block.savingsAmount)}
                </span>
              </div>
            </div>
          </div>
        )

      case 'savings_progress':
        return (
          <div
            key={key}
            className="rounded-3xl border border-[#8EB2DE] bg-[#A8C6EA]/30 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#11324F]">
                {block.title}
              </h3>
              {block.requiredPerPeriod !== undefined && block.periodUnit && (
                <span className="rounded-full bg-white px-2.5 py-0.5 font-display text-xs font-bold tabular-nums text-[#367E50]">
                  {formatINR(block.requiredPerPeriod)}/{block.periodUnit}
                </span>
              )}
            </div>
            <div className="mt-2.5">
              <PlayProgressBar
                percent={block.percentComplete}
                tone="primary"
                label={block.title}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs font-semibold tabular-nums text-[#11324F]">
              <span>Saved: {formatINR(block.savedAmount)}</span>
              <span>Target: {formatINR(block.targetAmount)}</span>
            </div>
          </div>
        )

      case 'calculation_result': {
        const verdictStyle =
          block.verdict === 'positive'
            ? 'border-[#9ADCA9] bg-[#B9EBC5]/45 text-[#07381E]'
            : block.verdict === 'warning'
              ? 'border-[#FFB8A9] bg-[#FFF0EE] text-[#350F08]'
              : block.verdict === 'caution'
                ? 'border-[#F2C36B] bg-[#FFD98E]/45 text-[#402D00]'
                : 'border-[#E3EBDF] bg-[#FFF9F0] text-[#263B30]'
        return (
          <div
            key={key}
            className={`rounded-3xl border-[1.5px] p-4 ${verdictStyle}`}
          >
            <h3 className="font-display text-sm font-bold">{block.title}</h3>
            <p className="mt-1 text-xs leading-relaxed opacity-90">
              {block.summary}
            </p>
            {block.metrics.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {block.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl bg-white/80 px-3 py-2 text-[#263B30]"
                  >
                    <span className="block text-[10px] font-semibold text-[#4D6357]">
                      {m.label}
                    </span>
                    <span className="font-display text-xs font-bold tabular-nums">
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      }

      case 'proposed_plan':
        return (
          <ProposedPlanCard
            key={key}
            block={block}
            onSaveDraft={onSavePlan}
            onApplyToCloud={onApplyPlanToCloud}
          />
        )

      case 'missing_info_warning':
        return (
          <div
            key={key}
            className="rounded-2xl border border-[#F2C36B] bg-[#FFF4DB] p-3.5 text-xs text-[#402D00]"
          >
            <p className="font-display text-sm font-bold">{block.title}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {block.missingItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )

      case 'privacy_notice':
        return (
          <div
            key={key}
            className="rounded-2xl border border-[#C5B3FF] bg-[#DCD0FF]/45 p-3.5 text-xs text-[#1E1539]"
          >
            <p className="leading-relaxed">{block.message}</p>
            {block.canEnableContext && (
              <button
                type="button"
                onClick={() => setOpenDrawer('privacy')}
                className="mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white px-3 py-1 font-bold text-[#1E1539] shadow-2xs"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Open Privacy Controls
              </button>
            )}
          </div>
        )
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Top Controls & Honest Active Engine Bar */}
      <PlayCard tone="white" className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleDrawer('privacy')}
              aria-expanded={openDrawer === 'privacy'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                sharedCount === 0
                  ? 'bg-[#EEF2EB] text-[#263B30]'
                  : 'bg-[#B9EBC5] text-[#07381E]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#367E50]" aria-hidden="true" />
              <span>
                {sharedCount === 0 ? 'Privacy: 0 shared' : `Sharing ${sharedCount}`}
              </span>
              {openDrawer === 'privacy' ? (
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('models')}
              aria-expanded={openDrawer === 'models'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                isGenerativeLive
                  ? 'bg-[#DCD0FF] text-[#1E1539]'
                  : 'border border-[#D0E8D8] bg-[#FFF9F0] text-[#263B30]'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Model</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('history')}
              aria-expanded={openDrawer === 'history'}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E3EBDF] bg-white px-3 py-1.5 text-xs font-semibold text-[#263B30] hover:bg-[#EEF2EB]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chats ({threads.length})</span>
            </button>

            {savedPlans.length > 0 && (
              <button
                type="button"
                onClick={() => toggleDrawer('drafts')}
                aria-expanded={openDrawer === 'drafts'}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#FFD98E]/70 px-3 py-1.5 text-xs font-bold text-[#402D00]"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                Drafts ({savedPlans.length})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onCreateNewThread()
              void resetAndroidConversation()
              setOpenDrawer(null)
            }}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#367E50] px-3 py-1.5 font-display text-xs font-bold text-white"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            New
          </button>
        </div>

        {/* Honest Engine Mode Status Line */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl bg-[#FFF9F0] px-3 py-2 text-[11px] text-[#4D6357] border border-[#E3EBDF]">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
              isGenerativeLive
                ? 'bg-[#DCD0FF] text-[#1E1539]'
                : 'bg-[#EEF2EB] text-[#263B30]'
            }`}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {isGenerativeLive ? 'Generative On-Device AI' : 'Fallback Mode'}
          </span>
          <span>
            Running <strong>{activeEngineLabel}</strong> · Local only, zero
            cloud AI.
          </span>
        </div>

        {/* Remembered Conversation Facts Strip */}
        {memoryChips.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#4D6357]">
              Pip remembers:
            </span>
            {memoryChips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-[#D0E8D8] bg-[#EEF9F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#07381E] tabular-nums"
              >
                {chip}
              </span>
            ))}
          </div>
        )}

        {/* Drawer 1: Privacy Context Toggles */}
        {openDrawer === 'privacy' && (
          <div className="mt-3 space-y-2.5 rounded-2xl border border-[#D0E8D8] bg-[#FFF9F0] p-3.5 text-xs">
            <p className="font-display text-xs font-bold text-[#263B30]">
              Choose what Pip may see (all OFF by default)
            </p>
            <p className="text-[11px] text-[#4D6357]">
              Only anonymized totals are shared — never your email, name, or raw
              transaction notes.
            </p>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E3EBDF] bg-white px-3 py-2.5">
              <span className="font-semibold text-[#263B30]">
                Monthly spending summary ({reportingMonthLabel})
              </span>
              <input
                type="checkbox"
                checked={consent.shareMonthlySummary}
                onChange={(e) =>
                  onConsentChange({
                    ...consent,
                    shareMonthlySummary: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#367E50]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E3EBDF] bg-white px-3 py-2.5">
              <span className="font-semibold text-[#263B30]">
                Monthly budget &amp; remaining cushion
              </span>
              <input
                type="checkbox"
                checked={consent.shareBudgetSummary}
                onChange={(e) =>
                  onConsentChange({
                    ...consent,
                    shareBudgetSummary: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#367E50]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E3EBDF] bg-white px-3 py-2.5">
              <span className="font-semibold text-[#263B30]">
                Primary savings goal progress
              </span>
              <input
                type="checkbox"
                checked={consent.shareSelectedSavingsGoal}
                onChange={(e) =>
                  onConsentChange({
                    ...consent,
                    shareSelectedSavingsGoal: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#367E50]"
              />
            </label>
          </div>
        )}

        {/* Drawer 2: AI Model Manager */}
        {openDrawer === 'models' && (
          <div className="mt-3 rounded-2xl border border-[#C5B3FF] bg-white p-3.5">
            <ModelManagerCard compact onRuntimeChanged={refreshProviders} />
          </div>
        )}

        {/* Drawer 3: Multi-Conversation History */}
        {openDrawer === 'history' && (
          <div className="mt-3 space-y-2 rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display font-bold text-[#263B30]">
                Session Conversations (account-isolated)
              </p>
              <button
                type="button"
                onClick={() => {
                  onClearHistory()
                  void resetAndroidConversation()
                  setOpenDrawer(null)
                }}
                className="text-[11px] font-bold text-[#BA1A1A] hover:underline"
              >
                Clear All
              </button>
            </div>
            <div className="space-y-1.5">
              {threads.map((t) => {
                const isCurrent = t.id === activeThreadId
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isCurrent
                        ? 'border-[#367E50] bg-[#EEF9F1]'
                        : 'border-[#E3EBDF] bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectThread(t.id)
                        setOpenDrawer(null)
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate font-semibold text-[#263B30]">
                        {t.title}
                      </span>
                      <span className="text-[10px] text-[#4D6357]">
                        {t.messages.length} messages
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteThread(t.id)}
                      aria-label={`Delete conversation ${t.title}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#4D6357] hover:bg-[#FFF0EE] hover:text-[#BA1A1A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Drawer 4: Saved Draft Plans */}
        {openDrawer === 'drafts' && savedPlans.length > 0 && (
          <div className="mt-3 space-y-2 rounded-2xl border border-[#F2C36B] bg-[#FFF8E8] p-3.5">
            <p className="font-display text-xs font-bold text-[#402D00]">
              Saved Draft Plans (session-only, separate from live cloud records)
            </p>
            {savedPlans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-white p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-display font-bold text-[#263B30]">
                    {plan.title}
                  </p>
                  <p className="text-[11px] text-[#4D6357]">{plan.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePlan(plan.id)}
                  aria-label={`Delete saved plan ${plan.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#4D6357] hover:bg-[#FFF0EE] hover:text-[#BA1A1A]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </PlayCard>

      {/* Welcome Screen OR Active Conversation */}
      {messages.length === 0 ? (
        <div className="space-y-4">
          <PlayCard tone="lavender" className="p-6 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white/80 shadow-xs">
              <PipCharacter expression="waving" size="md" interactive animateFloat />
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-[#1E1539]">
              Ask Pip in English, Hindi, or Hinglish
            </h1>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#1E1539]/85">
              Calm, multi-turn decision help backed by exact local math — no
              judgment and no invented balances.
            </p>
          </PlayCard>

          <div className="grid grid-cols-2 gap-3">
            {STARTERS.map((starter) => {
              const Icon = starter.icon
              return (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => void sendToPip(starter.prompt, starter.id)}
                  className={`flex min-h-[104px] flex-col items-start justify-between rounded-3xl border-[1.5px] p-4 text-left shadow-[0_4px_14px_rgba(38,59,48,0.05)] transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] ${starter.tone}`}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/75">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="mt-2">
                    <span className="block font-display text-sm font-bold leading-snug">
                      {starter.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] opacity-80">
                      {starter.subtitle}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4" aria-live="polite">
          {messages.map((msg, idx) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-[#367E50] px-4 py-3 text-sm text-white shadow-xs">
                    {msg.text}
                  </div>
                </div>
              )
            }

            const resp = msg.response
            if (!resp) return null
            const isLastMessage = idx === messages.length - 1

            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#9ADCA9] bg-[#B9EBC5]">
                  <PipCharacter expression={resp.expression} size="xs" />
                </div>
                <div className="min-w-0 flex-1 space-y-3 rounded-3xl rounded-tl-lg border-[1.5px] border-[#E3EBDF] bg-white p-4 shadow-[0_6px_18px_rgba(38,59,48,0.05)]">
                  {resp.blocks.map((block, bIdx) =>
                    renderBlock(block, `${msg.id}-b-${bIdx}`)
                  )}

                  {/* Honest Provider Badge + Copy & Regenerate Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF2EB] pt-2.5 text-[11px] text-[#4D6357]">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="h-3 w-3 text-[#367E50]" aria-hidden="true" />
                      {resp.providerLabel}
                      {resp.metrics?.usedLiveLlm && resp.metrics.latencyMs
                        ? ` · ${(resp.metrics.latencyMs / 1000).toFixed(1)}s`
                        : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(msg)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold hover:bg-[#EEF2EB]"
                      >
                        {copiedMsgId === msg.id ? (
                          <Check className="h-3 w-3 text-[#367E50]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        {copiedMsgId === msg.id ? 'Copied' : 'Copy'}
                      </button>

                      {isLastMessage && !isThinking && (
                        <button
                          type="button"
                          onClick={handleRegenerateLast}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold hover:bg-[#EEF2EB]"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          Regenerate
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}

          {isThinking && (
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#9ADCA9] bg-[#B9EBC5]">
                <PipCharacter
                  expression={streamingText ? 'explaining' : 'thinking'}
                  size="xs"
                />
              </div>
              <div className="min-w-0 flex-1 rounded-3xl border border-[#E3EBDF] bg-white px-4 py-3 text-sm text-[#263B30]">
                {streamingText ? (
                  <p className="whitespace-pre-line leading-relaxed">
                    {streamingText}
                    <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-[#367E50] align-middle" />
                  </p>
                ) : (
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#4D6357]">
                    <Loader2
                      className="h-4 w-4 animate-spin text-[#367E50]"
                      aria-hidden="true"
                    />
                    <span>Pip is thinking through your numbers...</span>
                  </div>
                )}
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleCancelGeneration}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EE] px-3 py-1 text-[11px] font-bold text-[#BA1A1A]"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    Stop
                  </button>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>
      )}

      {/* Composer Bar */}
      <form
        onSubmit={handleSubmit}
        className="play-card flex items-center gap-2 p-2.5"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          maxLength={400}
          placeholder="Ask Pip naturally (English, Hindi, or Hinglish)..."
          aria-label="Message Pip"
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-[#263B30] placeholder:text-[#7F9688] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isThinking}
          aria-label="Send message to Pip"
          className="play-btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}
