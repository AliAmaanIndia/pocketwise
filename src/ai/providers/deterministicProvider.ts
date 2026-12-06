import { formatINR } from '../../utils/format'
import {
  ConversationMemoryState,
  createEmptyMemory,
  hasNegativeNumericInput,
  PipIntent,
  updateMemoryFromMessage,
} from '../conversationMemory'
import {
  executeControlledTool,
  SpendSaveScenarioOption,
} from '../tools/financialTools'
import {
  PipProviderStatus,
  PipRequest,
  PipResponseBlock,
  PipStarterId,
  PipStructuredResponse,
} from '../types'
import { PipAIProvider } from './providerInterface'

export const DETERMINISTIC_PROVIDER_LABEL =
  'Guided Financial Assistant (Deterministic)'

function starterToIntent(starter?: PipStarterId): PipIntent | undefined {
  switch (starter) {
    case 'afford':
      return 'affordability'
    case 'split':
      return 'spend_save'
    case 'goal':
      return 'savings_goal'
    case 'spending':
      return 'spending_review'
    case 'budget':
      return 'budget_builder'
    case 'talk':
      return 'talk'
    default:
      return undefined
  }
}

function isHinglish(mem: ConversationMemoryState): boolean {
  return mem.language === 'hinglish' || mem.language === 'hi'
}

function buildEducationResponse(
  rawMessage: string,
  mem: ConversationMemoryState
): PipStructuredResponse {
  const lower = rawMessage.toLowerCase()
  let explanation =
    'Personal finance works best in three calm layers: protect essentials first, build a small emergency cushion, and then spend guilt-free within what remains.'

  if (lower.includes('50') && lower.includes('30') && lower.includes('20')) {
    explanation = isHinglish(mem)
      ? '50/30/20 rule simple hai: 50% zaroori kharch (travel, mess, bills), 30% apni pasand (chai, outing, shopping), aur 20% savings ke liye. Student life mein aap ise apne hisaab se 55/25/20 bhi kar sakte ho.'
      : 'The 50/30/20 guide splits your monthly money into 50% essentials (food, travel, bills), 30% everyday wants (outings, snacks), and 20% savings. Students can flex it — even saving 10–15% consistently builds great habits.'
  } else if (lower.includes('emergency')) {
    explanation =
      'An emergency fund is a separate safety cushion for sudden costs like a phone repair, medical visit, or urgent travel — so one surprise bill does not derail your whole month.'
  } else if (lower.includes('needs') && lower.includes('wants')) {
    explanation =
      'Needs are costs you must cover to get through the week (commute, basic meals, exam fees, recharge). Wants are enjoyable extras (cafes, movies, upgrades). Covering needs first lets you enjoy wants without stress.'
  } else if (lower.includes('inflation')) {
    explanation =
      'Inflation means prices gradually rise over time, so ₹100 buys slightly less next year than today. That is why tracking everyday costs and building steady savings matters.'
  }

  return {
    expression: 'explaining',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      { type: 'text', content: explanation },
      {
        type: 'single_choice',
        prompt: 'Want to try it with real numbers?',
        options: [
          { label: 'Build a ₹5,000 monthly budget', value: 'Build a ₹5000 monthly budget' },
          { label: 'Split ₹500 spend vs save', value: 'I have 500 rupees, help me split spend and save' },
        ],
      },
    ],
  }
}

function buildSpendSaveResponse(
  mem: ConversationMemoryState,
  request: PipRequest,
  toolsUsed: string[]
): PipStructuredResponse {
  const hinglish = isHinglish(mem)
  const blocks: PipResponseBlock[] = []

  if (mem.contradictionNote) {
    blocks.push({
      type: 'text',
      content: `Got it — ${mem.contradictionNote}`,
    })
  }

  // Step 1: Missing available funds
  if (mem.availableFunds === null || mem.availableFunds <= 0) {
    if (!mem.askedQuestions.includes('ask_available')) {
      mem.askedQuestions.push('ask_available')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        ...blocks,
        {
          type: 'text',
          content: hinglish
            ? 'Bilkul! Main aapko spend aur save ka clear split bana kar dikha sakta hoon, par main aapke paise guess nahi karunga.'
            : "Let's figure out a calm spend-vs-save split together. I never guess your cash on hand.",
        },
        {
          type: 'clarifying_question',
          question: hinglish
            ? 'Aapke paas abhi kitne rupaye available hain, aur aane wale zaroori kharche (transport, khana, recharge) kitne hain?'
            : 'How much money do you have available right now, and do you have any upcoming essential expenses (like transport, meals, or bills)?',
          hint: 'Example: "I have ₹500 and ₹150 is for transport"',
        },
        {
          type: 'single_choice',
          prompt: 'Or try a quick example:',
          options: [
            { label: '₹500 total · ₹150 transport', value: 'I have 500 rupees and 150 is for transport' },
            { label: '₹2,000 total · ₹600 essentials', value: 'I have 2000 rupees and 600 is for essentials' },
          ],
        },
      ],
    }
  }

  // Step 2: We know availableFunds, but user hasn't told us upcoming essentials yet!
  if (mem.upcomingEssentials === null) {
    if (!mem.askedQuestions.includes('ask_essentials')) {
      mem.askedQuestions.push('ask_essentials')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        ...blocks,
        {
          type: 'text',
          content: hinglish
            ? `Samajh gaya — aapke paas ${formatINR(mem.availableFunds)} hain${mem.socialOrDiscretionaryContext ? ' aur aap doston ke saath jaana chahte hain' : ''}, saath hi save bhi karna hai.`
            : `Got it — you have ${formatINR(mem.availableFunds)}${mem.socialOrDiscretionaryContext ? ' and want to enjoy time out with friends' : ''} while also setting something aside for savings.`,
        },
        {
          type: 'clarifying_question',
          question: hinglish
            ? `Plan banane se pehle ek chhota sawaal: kya ${formatINR(mem.availableFunds)} mein se koi zaroori kharcha (jaise transport, khana, ya recharge) nikalna hai, aur agla allowance/income kab aayega?`
            : `Before I suggest a split, do you need to cover any upcoming essentials (like transport, meals, or bills) from this ${formatINR(mem.availableFunds)} — and when do you expect your next allowance or income?`,
          hint: 'Reply e.g. "₹150 for transport" or "No upcoming essentials"',
        },
        {
          type: 'single_choice',
          prompt: 'Quick answers:',
          options: [
            { label: '₹150 for transport', value: '150 is required for transport' },
            { label: 'No upcoming essentials (₹0)', value: 'No upcoming essentials' },
          ],
        },
      ],
    }
  }

  // Step 3: We have BOTH availableFunds AND upcomingEssentials -> run controlled tools!
  const compareRes = executeControlledTool(
    'compareBudgetScenarios',
    {
      mode: 'spend_save',
      availableAmount: mem.availableFunds,
      essentialsAmount: mem.upcomingEssentials,
    },
    request.sharedContext
  )
  toolsUsed.push('compareBudgetScenarios')

  const splitPercent = mem.preferredSpendPercent ?? 40
  const splitRes = executeControlledTool(
    'calculateSpendSaveAllocation',
    {
      availableAmount: mem.availableFunds,
      essentialsAmount: mem.upcomingEssentials,
      spendPercent: splitPercent,
    },
    request.sharedContext
  )
  toolsUsed.push('calculateSpendSaveAllocation')

  const scenarioData = compareRes.data as {
    availableAmount: number
    essentialsAmount: number
    discretionaryAmount: number
    hasEssentialsDeficit: boolean
    deficitAmount: number
    options: SpendSaveScenarioOption[]
  }

  if (scenarioData.hasEssentialsDeficit) {
    return {
      expression: 'encouraging',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        ...blocks,
        {
          type: 'calculation_result',
          title: 'Essentials need protection first',
          verdict: 'warning',
          summary: `Your upcoming ${mem.essentialLabel || 'essentials'} (${formatINR(scenarioData.essentialsAmount)}) exceed your available ${formatINR(scenarioData.availableAmount)} by ${formatINR(scenarioData.deficitAmount)}. Skipping discretionary spending right now protects your must-pay costs.`,
          metrics: [
            { label: 'Available', value: formatINR(scenarioData.availableAmount) },
            { label: 'Essentials', value: formatINR(scenarioData.essentialsAmount) },
            { label: 'Shortfall', value: formatINR(scenarioData.deficitAmount) },
          ],
        },
      ],
    }
  }

  const chosen = splitRes.data as {
    availableAmount: number
    essentialsAmount: number
    discretionaryAmount: number
    spendAmount: number
    saveAmount: number
    spendPercent: number
    savePercent: number
  }

  const essName =
    mem.essentialLabel && mem.essentialLabel !== 'none'
      ? mem.essentialLabel
      : 'essentials'

  blocks.push({
    type: 'text',
    content: hinglish
      ? `Badhiya! ${formatINR(chosen.availableAmount)} mein se ${formatINR(chosen.essentialsAmount)} (${essName}) alag rakhne ke baad aapke paas ${formatINR(chosen.discretionaryAmount)} bachte hain. Neeche 3 balanced options aur interactive slider hai — final choice aapki hai:`
      : `After setting aside ${formatINR(chosen.essentialsAmount)} for ${essName} from your ${formatINR(chosen.availableAmount)}, you have ${formatINR(chosen.discretionaryAmount)} left for spending and saving. Here are three clear options with their trade-offs — adjust the slider anytime:`,
  })

  blocks.push({
    type: 'monetary_comparison',
    title: `3 Options for Your ${formatINR(chosen.discretionaryAmount)} Discretionary Pool`,
    items: scenarioData.options.map((opt) => ({
      label: opt.label,
      amount: opt.spendAmount,
      tone: opt.id === 'save_first' ? 'mint' : opt.id === 'balanced' ? 'lavender' : 'yellow',
      note: `Spend ${formatINR(opt.spendAmount)} · Save ${formatINR(opt.saveAmount)} — ${opt.tradeOff}`,
    })),
  })

  blocks.push({
    type: 'spend_save_slider',
    title: 'Interactive Spend vs Save Split',
    availableAmount: chosen.availableAmount,
    essentialsAmount: chosen.essentialsAmount,
    initialSpendPercent: chosen.spendPercent,
  })

  blocks.push({
    type: 'proposed_plan',
    planId: `split-${Date.now()}`,
    kind: 'spend_save_split',
    title: `Spend ${formatINR(chosen.spendAmount)} · Save ${formatINR(chosen.saveAmount)}`,
    summary: `From ${formatINR(chosen.availableAmount)} total (${formatINR(chosen.essentialsAmount)} ${essName} protected), enjoy ${formatINR(chosen.spendAmount)} and set aside ${formatINR(chosen.saveAmount)} for savings.`,
    essentialsAmount: chosen.essentialsAmount,
    spendAmount: chosen.spendAmount,
    saveAmount: chosen.saveAmount,
    canApplyToCloud: false,
  })

  return {
    expression: 'explaining',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks,
  }
}

function buildAffordabilityResponse(
  mem: ConversationMemoryState,
  request: PipRequest,
  toolsUsed: string[]
): PipStructuredResponse {
  const hinglish = isHinglish(mem)
  const sharedBudget = request.sharedContext.budgetSummary

  if (mem.purchasePrice === null || mem.purchasePrice <= 0) {
    if (!mem.askedQuestions.includes('ask_price')) {
      mem.askedQuestions.push('ask_price')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'text',
          content: hinglish
            ? 'Chalo aaram se check karte hain ki yeh kharidna aapke liye comfortable rahega ya nahi.'
            : "Let's check calmly whether this purchase fits comfortably — no guilt either way.",
        },
        {
          type: 'clarifying_question',
          question: sharedBudget?.hasSavedBudget
            ? 'How much does the item cost? (Include any upcoming essentials if you have them.)'
            : 'How much does the item cost, and how much money do you have available right now?',
          hint: sharedBudget?.hasSavedBudget
            ? `Using your opted-in remaining monthly budget (${formatINR(sharedBudget.remainingBudget)}), not your bank balance.`
            : 'Example: "Can I afford ₹600 headphones if I have ₹1,800?"',
        },
      ],
    }
  }

  const toolRes = executeControlledTool(
    'calculateAffordability',
    {
      purchasePrice: mem.purchasePrice,
      availableAmount: mem.availableFunds,
      upcomingEssentials: mem.upcomingEssentials ?? 0,
      savingsGoalReserve: request.sharedContext.savingsGoalSummary
        ? Math.min(request.sharedContext.savingsGoalSummary.remainingAmount, 1000)
        : 0,
    },
    request.sharedContext
  )
  toolsUsed.push('calculateAffordability')

  const evalRes = toolRes.data as {
    status: 'invalid' | 'needs_clarification' | 'affordable' | 'tight' | 'unaffordable'
    purchasePrice: number
    usableBeforePurchase: number | null
    remainingAfterPurchase: number | null
    shortfall: number
  }

  if (evalRes.status === 'needs_clarification') {
    if (!mem.askedQuestions.includes('ask_available')) {
      mem.askedQuestions.push('ask_available')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'missing_info_warning',
          title: 'Missing available amount',
          missingItems: [
            'How much money you currently have available (or turn on "Share monthly budget" in Privacy).',
          ],
        },
        {
          type: 'clarifying_question',
          question: hinglish
            ? `Item ki keemat ${formatINR(evalRes.purchasePrice)} hai. Aapke paas abhi iske liye kitne rupaye available hain?`
            : `I noted the cost of ${formatINR(evalRes.purchasePrice)}. How much money do you have available right now (after essentials)?`,
        },
      ],
    }
  }

  if (evalRes.status === 'unaffordable') {
    return {
      expression: 'encouraging',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'calculation_result',
          title: 'Better to pause or save up first',
          verdict: 'warning',
          summary: `${formatINR(evalRes.purchasePrice)} is ${formatINR(evalRes.shortfall)} more than your usable amount (${formatINR(evalRes.usableBeforePurchase ?? 0)}). Waiting protects your essentials and avoids borrowing.`,
          metrics: [
            { label: 'Item Cost', value: formatINR(evalRes.purchasePrice) },
            { label: 'Usable Now', value: formatINR(evalRes.usableBeforePurchase ?? 0) },
            { label: 'Shortfall', value: formatINR(evalRes.shortfall) },
          ],
        },
        {
          type: 'single_choice',
          prompt: 'Helpful next step:',
          options: [
            {
              label: `Save ${formatINR(evalRes.purchasePrice)} in 4 weeks`,
              value: `Help me save ${evalRes.purchasePrice} in 4 weeks`,
            },
          ],
        },
      ],
    }
  }

  const tight = evalRes.status === 'tight'
  return {
    expression: tight ? 'thinking' : 'celebrating',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      {
        type: 'calculation_result',
        title: tight ? 'Fits, but leaves a thin cushion' : 'Fits comfortably within your numbers',
        verdict: tight ? 'caution' : 'positive',
        summary: tight
          ? `You can cover ${formatINR(evalRes.purchasePrice)}, leaving ${formatINR(evalRes.remainingAfterPurchase ?? 0)}. Trade-off: buying now leaves little margin for surprises.`
          : `You can cover ${formatINR(evalRes.purchasePrice)} and still keep ${formatINR(evalRes.remainingAfterPurchase ?? 0)} untouched.`,
        metrics: [
          { label: 'Usable Now', value: formatINR(evalRes.usableBeforePurchase ?? 0) },
          { label: 'Purchase', value: formatINR(evalRes.purchasePrice) },
          { label: 'Remaining', value: formatINR(evalRes.remainingAfterPurchase ?? 0) },
        ],
      },
      {
        type: 'monetary_comparison',
        title: 'Before & After Purchase',
        items: [
          { label: 'Usable Now', amount: evalRes.usableBeforePurchase ?? 0, tone: 'sky' },
          { label: 'Cost', amount: evalRes.purchasePrice, tone: 'peach' },
          { label: 'Left Over', amount: evalRes.remainingAfterPurchase ?? 0, tone: tight ? 'yellow' : 'mint' },
        ],
      },
    ],
  }
}

function buildSavingsGoalResponse(
  mem: ConversationMemoryState,
  request: PipRequest,
  toolsUsed: string[]
): PipStructuredResponse {
  const sharedGoal = request.sharedContext.savingsGoalSummary
  const target = mem.savingsTarget ?? sharedGoal?.targetAmount ?? null
  const saved = mem.currentSaved ?? sharedGoal?.savedAmount ?? 0

  if (target === null || target <= 0) {
    if (!mem.askedQuestions.includes('ask_goal_details')) {
      mem.askedQuestions.push('ask_goal_details')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'clarifying_question',
          question:
            'What total amount are you saving toward, how much (if any) have you already saved, and in how many weeks or months?',
          hint: 'Example: "Save ₹3,000 in 6 weeks" or "Save ₹10,000 with ₹2,000 saved in 4 months"',
        },
        {
          type: 'single_choice',
          prompt: 'Quick presets:',
          options: [
            { label: 'Save ₹2,000 in 4 weeks', value: 'Save 2000 in 4 weeks' },
            { label: 'Save ₹6,000 in 3 months', value: 'Save 6000 in 3 months' },
          ],
        },
      ],
    }
  }

  const periodsCount = mem.timeframeCount ?? 4
  const periodUnit = mem.timeframeUnit ?? 'week'

  const planRes = executeControlledTool(
    'calculateSavingsPlan',
    {
      targetAmount: target,
      currentSaved: saved,
      periodsCount,
      periodUnit,
    },
    request.sharedContext
  )
  toolsUsed.push('calculateSavingsPlan')

  const plan = planRes.data as {
    status: 'invalid' | 'completed' | 'planned'
    targetAmount: number
    currentSaved: number
    remainingToSave: number
    periodsCount: number
    periodUnit: 'day' | 'week' | 'month'
    requiredPerPeriod: number
  }

  if (plan.status === 'completed') {
    return {
      expression: 'celebrating',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'savings_progress',
          title: 'Goal Reached!',
          targetAmount: plan.targetAmount,
          savedAmount: plan.currentSaved,
          remainingAmount: 0,
          percentComplete: 100,
        },
        {
          type: 'text',
          content: `You have already tracked ${formatINR(plan.currentSaved)} toward your ${formatINR(plan.targetAmount)} target!`,
        },
      ],
    }
  }

  const pct =
    plan.targetAmount > 0
      ? Math.min(100, Math.round((plan.currentSaved / plan.targetAmount) * 1000) / 10)
      : 0

  return {
    expression: 'encouraging',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      {
        type: 'text',
        content: `To reach ${formatINR(plan.targetAmount)} in ${plan.periodsCount} ${plan.periodUnit}${plan.periodsCount === 1 ? '' : 's'} (with ${formatINR(plan.currentSaved)} saved so far), setting aside ${formatINR(plan.requiredPerPeriod)} per ${plan.periodUnit} gets you there steadily.`,
      },
      {
        type: 'savings_progress',
        title: `Savings Pace (${plan.periodsCount} ${plan.periodUnit}${plan.periodsCount === 1 ? '' : 's'})`,
        targetAmount: plan.targetAmount,
        savedAmount: plan.currentSaved,
        remainingAmount: plan.remainingToSave,
        percentComplete: pct,
        requiredPerPeriod: plan.requiredPerPeriod,
        periodUnit: plan.periodUnit,
        periodsCount: plan.periodsCount,
      },
      {
        type: 'proposed_plan',
        planId: `goal-${Date.now()}`,
        kind: 'savings_goal',
        title: `Savings Target: ${formatINR(plan.targetAmount)}`,
        summary: `Save ${formatINR(plan.requiredPerPeriod)}/${plan.periodUnit} for ${plan.periodsCount} ${plan.periodUnit}${plan.periodsCount === 1 ? '' : 's'} to cover the remaining ${formatINR(plan.remainingToSave)}.`,
        savingsGoal: plan.targetAmount,
        canApplyToCloud: true,
      },
    ],
  }
}

function buildBudgetBuilderResponse(
  mem: ConversationMemoryState,
  request: PipRequest,
  toolsUsed: string[]
): PipStructuredResponse {
  const sharedBudget = request.sharedContext.budgetSummary
  const totalBudget =
    mem.monthlyBudgetMentioned ??
    mem.availableFunds ??
    (sharedBudget?.hasSavedBudget ? sharedBudget.monthlyBudget : null)

  if (totalBudget === null || totalBudget <= 0) {
    if (!mem.askedQuestions.includes('ask_budget')) {
      mem.askedQuestions.push('ask_budget')
    }
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'clarifying_question',
          question:
            'What monthly allowance or budget amount would you like to plan around?',
          hint: 'Example: "Build a ₹6,000 monthly budget"',
        },
        {
          type: 'single_choice',
          prompt: 'Quick student budgets:',
          options: [
            { label: '₹4,000 / month', value: 'Build a ₹4000 monthly budget' },
            { label: '₹6,000 / month', value: 'Build a ₹6000 monthly budget' },
            { label: '₹10,000 / month', value: 'Build a ₹10000 monthly budget' },
          ],
        },
      ],
    }
  }

  const cmp = executeControlledTool(
    'compareBudgetScenarios',
    { mode: 'monthly_budget', totalBudget },
    request.sharedContext
  )
  toolsUsed.push('compareBudgetScenarios')

  const data = cmp.data as {
    balanced: {
      totalBudget: number
      essentialsAmount: number
      wantsAmount: number
      savingsAmount: number
      essentialsPercent: number
      wantsPercent: number
      savingsPercent: number
    }
    studentSaver: { savingsAmount: number }
    tightEssentials: { essentialsAmount: number; savingsAmount: number }
  }

  const b = data.balanced
  return {
    expression: 'happy',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      ...(mem.contradictionNote
        ? [{ type: 'text' as const, content: mem.contradictionNote }]
        : []),
      {
        type: 'text',
        content: `Here is a balanced 50 / 30 / 20 plan for ${formatINR(b.totalBudget)}. If you want faster savings, a 50/20/30 saver mode sets aside ${formatINR(data.studentSaver.savingsAmount)}/month instead.`,
      },
      {
        type: 'budget_breakdown',
        title: `Monthly Plan (${formatINR(b.totalBudget)})`,
        totalBudget: b.totalBudget,
        essentialsAmount: b.essentialsAmount,
        wantsAmount: b.wantsAmount,
        savingsAmount: b.savingsAmount,
        essentialsPercent: b.essentialsPercent,
        wantsPercent: b.wantsPercent,
        savingsPercent: b.savingsPercent,
      },
      {
        type: 'proposed_plan',
        planId: `budget-${Date.now()}`,
        kind: 'monthly_budget',
        title: `Monthly Budget ${formatINR(b.totalBudget)} · Save ${formatINR(b.savingsAmount)}`,
        summary: `Essentials ${formatINR(b.essentialsAmount)} (50%) · Everyday Fun ${formatINR(b.wantsAmount)} (30%) · Savings ${formatINR(b.savingsAmount)} (20%).`,
        monthlyBudget: b.totalBudget,
        savingsGoal: b.savingsAmount,
        canApplyToCloud: true,
      },
    ],
  }
}

function buildSpendingReviewResponse(
  mem: ConversationMemoryState,
  request: PipRequest,
  toolsUsed: string[]
): PipStructuredResponse {
  const spendTool = executeControlledTool(
    'getSpendingSummary',
    {},
    request.sharedContext
  )
  const budgetTool = executeControlledTool(
    'getBudgetSummary',
    {},
    request.sharedContext
  )
  toolsUsed.push('getSpendingSummary', 'getBudgetSummary')

  if (!spendTool.ok || !request.sharedContext.monthlySummary) {
    return {
      expression: 'listening',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'privacy_notice',
          message:
            'Your monthly spending summary is private by default. Enable "Monthly spending summary" in Privacy Controls above if you want Pip to review anonymized totals, or type your numbers directly here.',
          canEnableContext: true,
        },
      ],
    }
  }

  const ms = request.sharedContext.monthlySummary
  const bs = budgetTool.ok ? request.sharedContext.budgetSummary : undefined
  const label = request.sharedContext.reportingMonthLabel

  if (ms.expenseCount === 0) {
    return {
      expression: 'curious',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'text',
          content: `No expenses are logged for ${label} yet. Add a couple of spends and I can analyze your top category and daily pace.`,
        },
      ],
    }
  }

  const metrics: { label: string; value: string }[] = [
    { label: `${label} Total`, value: formatINR(ms.totalSpent) },
    { label: 'Entries', value: `${ms.expenseCount}` },
  ]
  if (ms.topCategory) {
    metrics.push({
      label: 'Top Category',
      value: `${ms.topCategory} (${formatINR(ms.topCategoryAmount)})`,
    })
  }

  const summary = bs?.hasSavedBudget
    ? bs.isOverBudget
      ? `You spent ${formatINR(ms.totalSpent)} in ${label}, which is ${formatINR(Math.abs(bs.remainingBudget))} over your ${formatINR(bs.monthlyBudget)} monthly budget. Pause non-essentials and focus on core needs for the rest of the month.`
      : `You spent ${formatINR(ms.totalSpent)} of your ${formatINR(bs.monthlyBudget)} monthly budget (${bs.utilizationPercent}% used), leaving ${formatINR(bs.remainingBudget)} in remaining monthly budget (not bank balance).`
    : `You recorded ${ms.expenseCount} entries totaling ${formatINR(ms.totalSpent)} in ${label}.`

  return {
    expression: bs?.isOverBudget ? 'encouraging' : 'explaining',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      {
        type: 'calculation_result',
        title: `${label} Spending Review`,
        verdict: bs?.isOverBudget
          ? 'warning'
          : (bs?.utilizationPercent ?? 0) >= 80
            ? 'caution'
            : 'positive',
        summary,
        metrics,
      },
    ],
  }
}

function buildUnexpectedOrIrregularResponse(
  mem: ConversationMemoryState
): PipStructuredResponse {
  if (mem.activeIntent === 'irregular_income') {
    return {
      expression: 'explaining',
      providerLabel: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      updatedMemory: mem,
      blocks: [
        {
          type: 'text',
          content:
            'With irregular or freelance income, anchor your monthly plan to your lowest reliable month rather than your best month. Whenever a bigger payment arrives, cover upcoming essentials first and park extra funds into a buffer for slower weeks.',
        },
        {
          type: 'clarifying_question',
          question:
            'What is your lowest typical monthly amount, and what are your must-pay essentials each month?',
        },
      ],
    }
  }

  return {
    expression: 'encouraging',
    providerLabel: DETERMINISTIC_PROVIDER_LABEL,
    honestKind: 'deterministic_guided',
    updatedMemory: mem,
    blocks: [
      {
        type: 'text',
        content:
          mem.purchasePrice !== null
            ? `Surprise expenses like ${formatINR(mem.purchasePrice)} are stressful, and handling them calmly is what budgets are for. Let's protect your remaining essentials first and temporarily trim discretionary wants rather than borrowing.`
            : "Unexpected costs happen to everyone. Share the surprise cost and what you have available right now, and I'll help rebalance the rest of your week calmly.",
      },
      {
        type: 'clarifying_question',
        question:
          mem.purchasePrice !== null
            ? `How much do you have available right now after covering that ${formatINR(mem.purchasePrice)} surprise cost?`
            : 'How much is the unexpected expense, and how much money do you have available right now?',
      },
    ],
  }
}

export function generateDeterministicGroundedResponse(
  request: PipRequest
): {
  response: PipStructuredResponse
  toolsUsed: string[]
  groundedFactsSummary: string
} {
  const startMs = Date.now()
  const toolsUsed: string[] = []
  const baseMemory = request.memory ?? createEmptyMemory()

  // Reject negative monetary inputs clearly without crashing
  if (hasNegativeNumericInput(request.userMessage)) {
    return {
      toolsUsed,
      groundedFactsSummary: 'Invalid negative monetary amount supplied by user.',
      response: {
        expression: 'curious',
        providerLabel: DETERMINISTIC_PROVIDER_LABEL,
        honestKind: 'deterministic_guided',
        updatedMemory: baseMemory,
        metrics: { latencyMs: Date.now() - startMs, usedLiveLlm: false, toolsUsed },
        blocks: [
          {
            type: 'text',
            content:
              'Amounts need to be positive numbers (for example ₹150 or ₹500). Try re-entering the amount without a minus sign and I will recalculate cleanly.',
          },
        ],
      },
    }
  }

  const mem = updateMemoryFromMessage(
    baseMemory,
    request.userMessage,
    starterToIntent(request.starterId)
  )

  let response: PipStructuredResponse
  switch (mem.activeIntent) {
    case 'education':
      response = buildEducationResponse(request.userMessage, mem)
      break
    case 'spend_save':
      response = buildSpendSaveResponse(mem, request, toolsUsed)
      break
    case 'affordability':
      response = buildAffordabilityResponse(mem, request, toolsUsed)
      break
    case 'savings_goal':
      response = buildSavingsGoalResponse(mem, request, toolsUsed)
      break
    case 'budget_builder':
      response = buildBudgetBuilderResponse(mem, request, toolsUsed)
      break
    case 'spending_review':
      response = buildSpendingReviewResponse(mem, request, toolsUsed)
      break
    case 'unexpected_expense':
    case 'irregular_income':
      response = buildUnexpectedOrIrregularResponse(mem)
      break
    case 'talk':
    default:
      response = {
        expression: 'waving',
        providerLabel: DETERMINISTIC_PROVIDER_LABEL,
        honestKind: 'deterministic_guided',
        updatedMemory: mem,
        blocks: [
          {
            type: 'text',
            content: isHinglish(mem)
              ? 'Namaste! Main Pip hoon — aapka calm pocket-money companion. Spend vs save split, purchase check, ya monthly budget banana ho, bas seedha pooch lo.'
              : "Hi! I'm Pip, your calm pocket-money companion. Ask me in plain English or Hinglish about splitting pocket money, checking a purchase, planning a savings goal, or understanding a money concept.",
          },
          {
            type: 'single_choice',
            prompt: 'Popular places to start:',
            options: [
              { label: 'Split ₹500 with friends & savings', value: 'I have 500 rupees and my friends are asking me to go out, but I also want to save.' },
              { label: 'Can I afford a purchase?', value: 'Can I afford a purchase right now?' },
              { label: 'Plan a savings goal', value: 'Help me plan my savings goal' },
              { label: 'Explain 50/30/20 rule', value: 'Explain the 50/30/20 budget rule' },
            ],
          },
        ],
      }
      break
  }

  response.metrics = {
    latencyMs: Date.now() - startMs,
    usedLiveLlm: false,
    toolsUsed,
  }

  const factParts: string[] = []
  for (const b of response.blocks) {
    if (b.type === 'text') factParts.push(b.content)
    if (b.type === 'calculation_result') factParts.push(`${b.title}: ${b.summary}`)
    if (b.type === 'clarifying_question') factParts.push(`Ask user: ${b.question}`)
  }

  return {
    response,
    toolsUsed,
    groundedFactsSummary: factParts.join(' | ').slice(0, 700),
  }
}

export const deterministicPipProvider: PipAIProvider = {
  id: 'deterministic',
  label: DETERMINISTIC_PROVIDER_LABEL,
  honestKind: 'deterministic_guided',

  async getStatus(): Promise<PipProviderStatus> {
    return {
      id: 'deterministic',
      label: DETERMINISTIC_PROVIDER_LABEL,
      honestKind: 'deterministic_guided',
      available: true,
      isLocalOnly: true,
      description:
        'Always-available local deterministic financial guide with multi-turn memory and verified integer-paise math. Used automatically when no on-device LLM is installed.',
    }
  },

  async sendMessage(
    request: PipRequest,
    signal?: AbortSignal
  ): Promise<PipStructuredResponse> {
    if (signal?.aborted) {
      throw new DOMException('Request cancelled', 'AbortError')
    }
    return generateDeterministicGroundedResponse(request).response
  },
}
