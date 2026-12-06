import {
  calculateBudgetAllocation,
  calculateRequiredPeriodicSavings,
  calculateSpendSaveSplit,
  evaluatePurchaseAffordability,
} from '../../engine/financialEngine'
import { formatINR } from '../../utils/format'
import {
  PipProviderStatus,
  PipRequest,
  PipResponseBlock,
  PipStarterId,
  PipStructuredResponse,
} from '../types'
import { PipAIProvider } from './providerInterface'

const PROVIDER_LABEL = 'Guided Financial Assistant (Deterministic)'

function extractNumbers(text: string): number[] {
  // Remove commas inside Indian/international numbers like 5,000 or 10,000
  const cleaned = text.replace(/(\d),(?=\d)/g, '$1')
  const matches = cleaned.match(/\d+(?:\.\d{1,2})?/g)
  if (!matches) return []
  return matches.map(Number).filter((n) => Number.isFinite(n) && n >= 0)
}

function extractTimeframe(text: string): {
  count: number
  unit: 'day' | 'week' | 'month'
} | null {
  const match = text.match(/(\d+)\s*(day|days|week|weeks|month|months)\b/i)
  if (!match) return null
  const count = Number(match[1])
  if (!Number.isFinite(count) || count <= 0) return null
  const rawUnit = match[2].toLowerCase()
  const unit: 'day' | 'week' | 'month' = rawUnit.startsWith('day')
    ? 'day'
    : rawUnit.startsWith('week')
      ? 'week'
      : 'month'
  return { count, unit }
}

function detectIntent(
  message: string,
  starterId?: PipStarterId,
  lastStarterId?: PipStarterId
): PipStarterId {
  if (starterId) return starterId
  const lower = message.toLowerCase()
  if (
    lower.includes('afford') ||
    lower.includes('should i buy') ||
    lower.includes('can i buy') ||
    lower.includes('worth buying')
  ) {
    return 'afford'
  }
  if (
    lower.includes('split') ||
    lower.includes('spend or save') ||
    lower.includes('spend vs save') ||
    lower.includes('essentials') ||
    lower.includes('pocket money')
  ) {
    return 'split'
  }
  if (
    lower.includes('goal') ||
    lower.includes('save for') ||
    lower.includes('savings plan') ||
    lower.includes('reach my savings')
  ) {
    return 'goal'
  }
  if (
    lower.includes('spending') ||
    lower.includes('where is my money') ||
    lower.includes('summary') ||
    lower.includes('insights')
  ) {
    return 'spending'
  }
  if (
    lower.includes('build a budget') ||
    lower.includes('monthly budget') ||
    lower.includes('50/30/20') ||
    lower.includes('budget plan')
  ) {
    return 'budget'
  }
  if (lastStarterId && extractNumbers(message).length > 0) {
    return lastStarterId
  }
  return 'talk'
}

function findRecentStarter(request: PipRequest): PipStarterId | undefined {
  for (let i = request.history.length - 1; i >= 0; i -= 1) {
    const msg = request.history[i]
    if (msg.starterId) return msg.starterId
  }
  return undefined
}

function handleAffordFlow(request: PipRequest): PipStructuredResponse {
  const nums = extractNumbers(request.userMessage)
  const sharedBudget = request.sharedContext.budgetSummary
  const sharedGoal = request.sharedContext.savingsGoalSummary

  if (nums.length === 0) {
    const blocks: PipResponseBlock[] = [
      {
        type: 'text',
        content:
          "Let's figure out if it fits comfortably right now — no guilt either way.",
      },
      {
        type: 'clarifying_question',
        question: sharedBudget?.hasSavedBudget
          ? 'How much does the item cost? (You can also add any upcoming essentials, like "₹800 item, ₹300 essentials".)'
          : 'How much does the item cost, and how much money do you have set aside to use right now? (For example: "₹600 item from ₹2,000 available".)',
        hint: sharedBudget?.hasSavedBudget
          ? `Using your opted-in remaining monthly budget (${formatINR(sharedBudget.remainingBudget)}).`
          : 'Pip never guesses your balance — share your budget summary in Privacy or type your available amount.',
      },
      {
        type: 'single_choice',
        prompt: 'Or try a quick example:',
        options: [
          { label: '₹450 treat from ₹1,500 available', value: 'Can I afford ₹450 with ₹1500 available and ₹300 essentials?' },
          { label: '₹1,200 headphones from ₹2,000', value: 'Can I afford ₹1200 with ₹2000 available and ₹400 essentials?' },
        ],
      },
    ]
    return {
      expression: 'curious',
      blocks,
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const purchasePrice = nums[0]
  const lower = request.userMessage.toLowerCase()
  let availableAmount: number | null = null
  let upcomingEssentials = 0

  if (nums.length >= 2) {
    if (lower.includes('essential') && nums.length === 2 && sharedBudget?.hasSavedBudget) {
      upcomingEssentials = nums[1]
    } else {
      availableAmount = nums[1]
      upcomingEssentials = nums[2] ?? 0
    }
  }

  const result = evaluatePurchaseAffordability({
    purchasePrice,
    availableAmount,
    monthlyBudget:
      availableAmount === null && sharedBudget?.hasSavedBudget
        ? sharedBudget.monthlyBudget
        : null,
    spentSoFar:
      availableAmount === null && sharedBudget?.hasSavedBudget
        ? Math.max(0, sharedBudget.monthlyBudget - sharedBudget.remainingBudget)
        : null,
    upcomingEssentials,
    savingsGoalReserve: sharedGoal ? Math.min(sharedGoal.remainingAmount, 1000) : 0,
  })

  if (result.status === 'needs_clarification') {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'missing_info_warning',
          title: 'Need one more number before deciding',
          missingItems: [
            'How much money you currently have available (or turn on "Share budget summary" in Privacy).',
          ],
        },
        {
          type: 'clarifying_question',
          question: `I see the item costs ${formatINR(purchasePrice)}. How much money do you have available for it right now?`,
          hint: 'Example: "₹500 item with ₹1800 available and ₹300 essentials"',
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  if (result.status === 'unaffordable') {
    return {
      expression: 'encouraging',
      blocks: [
        {
          type: 'calculation_result',
          title: 'Best to pause on this purchase for now',
          verdict: 'warning',
          summary: `After setting aside ${formatINR(upcomingEssentials)} for essentials, ${formatINR(result.purchasePrice)} is ${formatINR(result.shortfall)} above your usable amount (${formatINR(result.usableBeforePurchase ?? 0)}).`,
          metrics: [
            { label: 'Item Price', value: formatINR(result.purchasePrice) },
            { label: 'Usable Before Purchase', value: formatINR(result.usableBeforePurchase ?? 0) },
            { label: 'Shortfall', value: formatINR(result.shortfall) },
          ],
        },
        {
          type: 'text',
          content:
            'Waiting or saving up a small amount each week keeps your essentials stress-free. Want to turn this into a gentle savings goal?',
        },
        {
          type: 'single_choice',
          prompt: 'Next step:',
          options: [
            { label: `Save ${formatINR(purchasePrice)} in 4 weeks`, value: `Help me save ${purchasePrice} in 4 weeks` },
            { label: 'Try a spend vs save split instead', value: `Split ${Math.max(500, availableAmount ?? 500)} with ${upcomingEssentials} essentials` },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const isTight = result.status === 'tight'
  return {
    expression: isTight ? 'thinking' : 'celebrating',
    blocks: [
      {
        type: 'calculation_result',
        title: isTight
          ? 'Fits, but leaves a tight cushion'
          : 'Comfortable fit within your numbers',
        verdict: isTight ? 'caution' : 'positive',
        summary: isTight
          ? `You can cover ${formatINR(result.purchasePrice)}, leaving ${formatINR(result.remainingAfterPurchase ?? 0)} afterwards. Double-check upcoming meals or travel before buying.`
          : `You can afford ${formatINR(result.purchasePrice)} while still keeping ${formatINR(result.remainingAfterPurchase ?? 0)} as breathing room.`,
        metrics: [
          { label: 'Usable Available', value: formatINR(result.usableBeforePurchase ?? 0) },
          { label: 'Purchase Cost', value: formatINR(result.purchasePrice) },
          { label: 'Left After Purchase', value: formatINR(result.remainingAfterPurchase ?? 0) },
        ],
      },
      {
        type: 'monetary_comparison',
        title: 'Before & After Snapshot',
        items: [
          { label: 'Usable Now', amount: result.usableBeforePurchase ?? 0, tone: 'sky' },
          { label: 'Purchase', amount: result.purchasePrice, tone: 'peach' },
          {
            label: 'Remaining Cushion',
            amount: result.remainingAfterPurchase ?? 0,
            tone: isTight ? 'yellow' : 'mint',
          },
        ],
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

function handleSpendSaveFlow(request: PipRequest): PipStructuredResponse {
  const nums = extractNumbers(request.userMessage)
  const sharedBudget = request.sharedContext.budgetSummary

  let availableAmount = nums[0] ?? 0
  let essentialsAmount = nums[1] ?? 0
  let initialSpendPercent = 40

  if (nums.length === 0 && sharedBudget?.hasSavedBudget && sharedBudget.remainingBudget > 0) {
    availableAmount = sharedBudget.remainingBudget
    essentialsAmount = Math.round(availableAmount * 0.25)
  }

  if (availableAmount <= 0) {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'text',
          content:
            'Let’s split your money cleanly so essentials stay safe first, then you pick how much to enjoy vs. save!',
        },
        {
          type: 'clarifying_question',
          question:
            'How much money do you have available right now, and how much goes to upcoming essentials?',
          hint: 'Example: "₹500 available, ₹150 essentials" or "₹2000 pocket money, ₹600 travel"',
        },
        {
          type: 'single_choice',
          prompt: 'Quick simulations:',
          options: [
            { label: '₹500 total · ₹150 essentials', value: 'Split ₹500 with ₹150 essentials' },
            { label: '₹2,000 total · ₹600 essentials', value: 'Split ₹2000 with ₹600 essentials' },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  // Check if user specified a spend percentage like "40%"
  const pctMatch = request.userMessage.match(/(\d{1,3})\s*%/)
  if (pctMatch) {
    const parsedPct = Number(pctMatch[1])
    if (Number.isFinite(parsedPct) && parsedPct >= 0 && parsedPct <= 100) {
      initialSpendPercent = parsedPct
    }
  }

  const split = calculateSpendSaveSplit({
    availableAmount,
    essentialsAmount,
    spendPercent: initialSpendPercent,
  })

  if (split.hasEssentialsDeficit) {
    return {
      expression: 'encouraging',
      blocks: [
        {
          type: 'calculation_result',
          title: 'Essentials need priority first',
          verdict: 'warning',
          summary: `Your upcoming essentials (${formatINR(split.essentialsAmount)}) are ${formatINR(split.deficitAmount)} higher than your available ${formatINR(split.availableAmount)}. Hold off on discretionary spending until essentials are covered.`,
          metrics: [
            { label: 'Available', value: formatINR(split.availableAmount) },
            { label: 'Essentials Needed', value: formatINR(split.essentialsAmount) },
            { label: 'Gap to Cover', value: formatINR(split.deficitAmount) },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  return {
    expression: 'explaining',
    blocks: [
      {
        type: 'text',
        content: `After protecting ${formatINR(split.essentialsAmount)} for essentials, you have ${formatINR(split.discretionaryAmount)} left to split. Slide below to explore your comfort zone — every rupee is conserved automatically.`,
      },
      {
        type: 'spend_save_slider',
        title: 'Interactive Spend vs Save Split',
        availableAmount: split.availableAmount,
        essentialsAmount: split.essentialsAmount,
        initialSpendPercent: split.spendPercent,
      },
      {
        type: 'proposed_plan',
        planId: `split-${Date.now()}`,
        kind: 'spend_save_split',
        title: `Spend ${formatINR(split.spendAmount)} · Save ${formatINR(split.saveAmount)}`,
        summary: `From ${formatINR(split.availableAmount)} total (${formatINR(split.essentialsAmount)} essentials protected), set aside ${formatINR(split.saveAmount)} for savings and keep ${formatINR(split.spendAmount)} for guilt-free spending.`,
        spendAmount: split.spendAmount,
        saveAmount: split.saveAmount,
        essentialsAmount: split.essentialsAmount,
        canApplyToCloud: false,
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

function handleSavingsGoalFlow(request: PipRequest): PipStructuredResponse {
  const nums = extractNumbers(request.userMessage)
  const timeframe = extractTimeframe(request.userMessage)
  const sharedGoal = request.sharedContext.savingsGoalSummary

  let targetAmount = nums[0] ?? sharedGoal?.targetAmount ?? 0
  let currentSaved = sharedGoal?.savedAmount ?? 0

  // If user passed two numbers before timeframe (e.g. "save 3000 have 500 in 5 weeks")
  if (nums.length >= 2 && (!timeframe || nums[1] !== timeframe.count)) {
    currentSaved = nums[1]
  }

  if (targetAmount <= 0) {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'text',
          content:
            "I'd love to map out a calm, realistic savings pace for your goal.",
        },
        {
          type: 'clarifying_question',
          question: 'What target amount are you saving for, and in how many weeks or months?',
          hint: 'Example: "Save ₹3,000 in 6 weeks" or "Save ₹10,000 with ₹2,000 already saved in 4 months"',
        },
        {
          type: 'single_choice',
          prompt: 'Try a sample goal:',
          options: [
            { label: 'Save ₹2,000 in 4 weeks', value: 'Save ₹2000 in 4 weeks' },
            { label: 'Save ₹5,000 in 3 months', value: 'Save ₹5000 in 3 months' },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const periodsCount = timeframe?.count ?? 4
  const periodUnit = timeframe?.unit ?? 'week'

  const plan = calculateRequiredPeriodicSavings({
    targetAmount,
    currentSaved,
    periodsCount,
    periodUnit,
  })

  if (plan.status === 'completed') {
    return {
      expression: 'celebrating',
      blocks: [
        {
          type: 'savings_progress',
          title: 'Goal Already Reached!',
          targetAmount: plan.targetAmount,
          savedAmount: plan.currentSaved,
          remainingAmount: 0,
          percentComplete: 100,
        },
        {
          type: 'text',
          content: `You have already tracked ${formatINR(plan.currentSaved)} toward your ${formatINR(plan.targetAmount)} target. Amazing discipline!`,
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const unitLabel = periodUnit === 'day' ? 'day' : periodUnit === 'week' ? 'week' : 'month'
  const pct =
    plan.targetAmount > 0
      ? Math.min(100, Math.round((plan.currentSaved / plan.targetAmount) * 1000) / 10)
      : 0

  return {
    expression: 'encouraging',
    blocks: [
      {
        type: 'text',
        content: `To reach ${formatINR(plan.targetAmount)} over ${plan.periodsCount} ${unitLabel}${plan.periodsCount === 1 ? '' : 's'}, setting aside ${formatINR(plan.requiredPerPeriod)} per ${unitLabel} gets you there without falling short.`,
      },
      {
        type: 'savings_progress',
        title: `Savings Pace (${plan.periodsCount} ${unitLabel}${plan.periodsCount === 1 ? '' : 's'})`,
        targetAmount: plan.targetAmount,
        savedAmount: plan.currentSaved,
        remainingAmount: plan.remainingToSave,
        percentComplete: pct,
        requiredPerPeriod: plan.requiredPerPeriod,
        periodUnit,
        periodsCount: plan.periodsCount,
      },
      {
        type: 'proposed_plan',
        planId: `goal-${Date.now()}`,
        kind: 'savings_goal',
        title: `Savings Target: ${formatINR(plan.targetAmount)}`,
        summary: `Save ${formatINR(plan.requiredPerPeriod)}/${unitLabel} for ${plan.periodsCount} ${unitLabel}${plan.periodsCount === 1 ? '' : 's'} to cover the remaining ${formatINR(plan.remainingToSave)}.`,
        savingsGoal: plan.targetAmount,
        canApplyToCloud: true,
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

function handleSpendingFlow(request: PipRequest): PipStructuredResponse {
  const { monthlySummary, budgetSummary, reportingMonthLabel } = request.sharedContext

  if (!monthlySummary) {
    return {
      expression: 'listening',
      blocks: [
        {
          type: 'privacy_notice',
          message:
            'Your monthly spending summary is private by default and not shared with Pip yet. Turn on "Monthly spending summary" above if you want Pip to review aggregated totals — or type your numbers directly here.',
          canEnableContext: true,
        },
        {
          type: 'single_choice',
          prompt: 'Or explore without sharing account data:',
          options: [
            { label: 'Split ₹500 pocket money', value: 'Split ₹500 with ₹150 essentials' },
            { label: 'Build a ₹5,000 monthly budget', value: 'Build a ₹5000 monthly budget' },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  if (monthlySummary.expenseCount === 0) {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'text',
          content: `You haven't logged any expenses in ${reportingMonthLabel} yet. Add a couple of everyday spends and Pip can highlight your top category and daily pace.`,
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const metrics: { label: string; value: string }[] = [
    { label: `${reportingMonthLabel} Total`, value: formatINR(monthlySummary.totalSpent) },
    { label: 'Logged Entries', value: `${monthlySummary.expenseCount}` },
  ]
  if (monthlySummary.topCategory) {
    metrics.push({
      label: 'Top Category',
      value: `${monthlySummary.topCategory} (${formatINR(monthlySummary.topCategoryAmount)})`,
    })
  }
  if (monthlySummary.smallPurchasesCount > 0) {
    metrics.push({
      label: 'Small Spends (≤₹300)',
      value: `${monthlySummary.smallPurchasesCount} (${formatINR(monthlySummary.smallPurchasesTotal)})`,
    })
  }

  const summaryLine = budgetSummary?.hasSavedBudget
    ? budgetSummary.isOverBudget
      ? `You spent ${formatINR(monthlySummary.totalSpent)} in ${reportingMonthLabel}, which is ${formatINR(Math.abs(budgetSummary.remainingBudget))} above your ${formatINR(budgetSummary.monthlyBudget)} monthly budget.`
      : `You spent ${formatINR(monthlySummary.totalSpent)} of your ${formatINR(budgetSummary.monthlyBudget)} budget (${budgetSummary.utilizationPercent}% used), leaving ${formatINR(budgetSummary.remainingBudget)} for the rest of ${reportingMonthLabel}.`
    : `You logged ${monthlySummary.expenseCount} expense${monthlySummary.expenseCount === 1 ? '' : 's'} totaling ${formatINR(monthlySummary.totalSpent)} in ${reportingMonthLabel}.`

  return {
    expression: budgetSummary?.isOverBudget ? 'encouraging' : 'explaining',
    blocks: [
      {
        type: 'calculation_result',
        title: `${reportingMonthLabel} Spending Snapshot`,
        verdict: budgetSummary?.isOverBudget
          ? 'warning'
          : (budgetSummary?.utilizationPercent ?? 0) >= 80
            ? 'caution'
            : 'positive',
        summary: summaryLine,
        metrics,
      },
      {
        type: 'text',
        content: monthlySummary.topCategory
          ? `Your biggest category is ${monthlySummary.topCategory} (${formatINR(monthlySummary.topCategoryAmount)}). Even a small 15–20% trim there goes straight toward your savings goal.`
          : 'Tracking every small UPI or cash spend consistently makes budgeting effortless.',
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

function handleBudgetBuilderFlow(request: PipRequest): PipStructuredResponse {
  const nums = extractNumbers(request.userMessage)
  const sharedBudget = request.sharedContext.budgetSummary
  const totalBudget =
    nums[0] ?? (sharedBudget?.hasSavedBudget ? sharedBudget.monthlyBudget : 0)

  if (totalBudget <= 0) {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'text',
          content:
            "Let's build a balanced monthly budget using a simple 50 / 30 / 20 guide (Essentials, Everyday Fun, Savings).",
        },
        {
          type: 'clarifying_question',
          question: 'What total monthly budget or allowance would you like to plan around?',
          hint: 'Example: "Build a ₹5,000 monthly budget" or "Plan ₹8,000 for this month"',
        },
        {
          type: 'single_choice',
          prompt: 'Popular student budgets:',
          options: [
            { label: '₹4,000 / month', value: 'Build a ₹4000 monthly budget' },
            { label: '₹6,000 / month', value: 'Build a ₹6000 monthly budget' },
            { label: '₹10,000 / month', value: 'Build a ₹10000 monthly budget' },
          ],
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  const alloc = calculateBudgetAllocation({
    totalBudget,
    essentialsPercent: 50,
    wantsPercent: 30,
    savingsPercent: 20,
  })

  if (!alloc.valid) {
    return {
      expression: 'curious',
      blocks: [
        {
          type: 'text',
          content: alloc.error ?? 'Please enter a positive monthly budget amount.',
        },
      ],
      providerLabel: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
    }
  }

  return {
    expression: 'happy',
    blocks: [
      {
        type: 'text',
        content: `Here is a balanced 50 / 30 / 20 monthly plan for ${formatINR(alloc.totalBudget)}. You can save it as a draft or apply it to your real monthly budget with one confirmation.`,
      },
      {
        type: 'budget_breakdown',
        title: `Monthly Plan for ${formatINR(alloc.totalBudget)}`,
        totalBudget: alloc.totalBudget,
        essentialsAmount: alloc.essentialsAmount,
        wantsAmount: alloc.wantsAmount,
        savingsAmount: alloc.savingsAmount,
        essentialsPercent: alloc.essentialsPercent,
        wantsPercent: alloc.wantsPercent,
        savingsPercent: alloc.savingsPercent,
      },
      {
        type: 'proposed_plan',
        planId: `budget-${Date.now()}`,
        kind: 'monthly_budget',
        title: `Monthly Budget ${formatINR(alloc.totalBudget)} · Save ${formatINR(alloc.savingsAmount)}`,
        summary: `Essentials ${formatINR(alloc.essentialsAmount)} (50%) · Everyday Wants ${formatINR(alloc.wantsAmount)} (30%) · Savings ${formatINR(alloc.savingsAmount)} (20%).`,
        monthlyBudget: alloc.totalBudget,
        savingsGoal: alloc.savingsAmount,
        canApplyToCloud: true,
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

function handleJustTalkFlow(request: PipRequest): PipStructuredResponse {
  const lower = request.userMessage.toLowerCase()
  const isStressed =
    lower.includes('stress') ||
    lower.includes('overwhelmed') ||
    lower.includes('guilty') ||
    lower.includes('overspent') ||
    lower.includes('worried')

  return {
    expression: isStressed ? 'encouraging' : 'waving',
    blocks: [
      {
        type: 'text',
        content: isStressed
          ? "Take a breath — overspending happens to everyone, and checking in is already a win. We don't need perfection; just one calm next step for the rest of the week."
          : "Hi! I'm Pip, your calm pocket-money companion. We can check if a purchase fits, split pocket money between spending and saving, or plan a savings goal together.",
      },
      {
        type: 'single_choice',
        prompt: 'What sounds most helpful right now?',
        options: [
          { label: 'Can I afford something?', value: 'Can I afford a purchase?' },
          { label: 'Split spend vs save', value: 'Help me split spend or save' },
          { label: 'Plan a savings goal', value: 'Help me reach my savings goal' },
          { label: 'Build a monthly budget', value: 'Build a monthly budget' },
        ],
      },
    ],
    providerLabel: PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
  }
}

export const deterministicPipProvider: PipAIProvider = {
  id: 'deterministic',
  label: PROVIDER_LABEL,
  honestKind: 'deterministic_guided',

  async getStatus(): Promise<PipProviderStatus> {
    return {
      id: 'deterministic',
      label: PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      available: true,
      isLocalOnly: true,
      description:
        'Runs 100% locally on your device using PocketWise’s verified financial engine. Zero external network calls and zero fabricated numbers.',
    }
  },

  async sendMessage(
    request: PipRequest,
    signal?: AbortSignal
  ): Promise<PipStructuredResponse> {
    if (signal?.aborted) {
      throw new DOMException('Request cancelled', 'AbortError')
    }

    const lastStarter = findRecentStarter(request)
    const intent = detectIntent(request.userMessage, request.starterId, lastStarter)

    switch (intent) {
      case 'afford':
        return handleAffordFlow(request)
      case 'split':
        return handleSpendSaveFlow(request)
      case 'goal':
        return handleSavingsGoalFlow(request)
      case 'spending':
        return handleSpendingFlow(request)
      case 'budget':
        return handleBudgetBuilderFlow(request)
      case 'talk':
      default:
        return handleJustTalkFlow(request)
    }
  },
}
