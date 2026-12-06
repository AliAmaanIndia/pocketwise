export type DetectedLanguage = 'en' | 'hi' | 'hinglish'

export type PipIntent =
  | 'spend_save'
  | 'affordability'
  | 'savings_goal'
  | 'budget_builder'
  | 'spending_review'
  | 'unexpected_expense'
  | 'irregular_income'
  | 'education'
  | 'talk'

export interface ConversationMemoryState {
  activeIntent: PipIntent | null
  language: DetectedLanguage
  availableFunds: number | null
  upcomingEssentials: number | null
  essentialLabel: string | null
  purchasePrice: number | null
  purchaseItem: string | null
  savingsTarget: number | null
  currentSaved: number | null
  timeframeCount: number | null
  timeframeUnit: 'day' | 'week' | 'month' | null
  monthlyBudgetMentioned: number | null
  incomeTiming: string | null
  preferredSpendPercent: number | null
  wantsToSave: boolean
  socialOrDiscretionaryContext: string | null
  askedQuestions: string[]
  selectedScenarios: string[]
  contradictionNote: string | null
  turnCount: number
}

export function createEmptyMemory(): ConversationMemoryState {
  return {
    activeIntent: null,
    language: 'en',
    availableFunds: null,
    upcomingEssentials: null,
    essentialLabel: null,
    purchasePrice: null,
    purchaseItem: null,
    savingsTarget: null,
    currentSaved: null,
    timeframeCount: null,
    timeframeUnit: null,
    monthlyBudgetMentioned: null,
    incomeTiming: null,
    preferredSpendPercent: null,
    wantsToSave: false,
    socialOrDiscretionaryContext: null,
    askedQuestions: [],
    selectedScenarios: [],
    contradictionNote: null,
    turnCount: 0,
  }
}

const HINGLISH_MARKERS =
  /\b(mere|mera|meri|paas|pas|rupaye|rupaiye|rupee|paise|paisa|bacha\w*|kharch\w*|dost\w*|bahar|jaana|jana|kharid\w*|lena|lu|loon|kitna|kitne|kya|main|mein|hai|hain|hoga|chahiye|mahin\w*|haft\w*|kiraya|khana|nahi|nhi|bhai|yaar|batao|samjhao|madad)\b/i

const DEVANAGARI_REGEX = /[\u0900-\u097F]/

export function detectLanguage(text: string): DetectedLanguage {
  if (DEVANAGARI_REGEX.test(text)) return 'hi'
  if (HINGLISH_MARKERS.test(text)) return 'hinglish'
  return 'en'
}

/**
 * Normalizes common Indian English typos, Hinglish spelling variants, and shorthand numbers
 * (e.g. "1.5k" -> "1500", "rs 500" -> "500", "₹1,500" -> "1500").
 */
export function normalizeFinancialText(raw: string): string {
  let s = raw
    // Convert Devanagari digits 0-9 to ASCII digits
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    // Remove commas inside numbers (1,500 -> 1500)
    .replace(/(\d),(?=\d)/g, '$1')
    // Expand "2k" / "1.5k" -> 2000 / 1500
    .replace(/\b(\d+(?:\.\d{1,2})?)\s*k\b/gi, (_, n: string) =>
      String(Math.round(Number(n) * 1000))
    )
    // Normalize frequent typos
    .replace(/\baf+ord\w*/gi, 'afford')
    .replace(/\bbudj[ea]t\w*/gi, 'budget')
    .replace(/\bexpens\w*|\bexpenc\w*/gi, 'expense')
    .replace(/\bsavng\w*|\bsavins?\b/gi, 'saving')
    .replace(/\bfrnd\w*|\bfrend\w*/gi, 'friends')
    .replace(/\btranport\w*|\btransprt\w*/gi, 'transport')
    .replace(/\bmony\b/gi, 'money')
    .replace(/\brupes?\b|\brs\.?\b|\binr\b|\brupaye\b|\brupaiye\b/gi, 'rupees')

  return s.trim()
}

export function extractPositiveNumbers(text: string): number[] {
  const norm = normalizeFinancialText(text)
  const matches = norm.match(/(?<![a-zA-Z0-9-])\d+(?:\.\d{1,2})?(?![a-zA-Z0-9%])/g)
  if (!matches) return []
  return matches.map(Number).filter((n) => Number.isFinite(n) && n >= 0)
}

export function hasNegativeNumericInput(text: string): boolean {
  return /(?:^|[\s₹$])-\d+(?:\.\d+)?/.test(text)
}

export function extractTimeframe(text: string): {
  count: number
  unit: 'day' | 'week' | 'month'
} | null {
  const norm = normalizeFinancialText(text)
  const match = norm.match(
    /(\d+)\s*(day|days|din|week|weeks|hafte|hafta|month|months|mahine|mahina)\b/i
  )
  if (!match) return null
  const count = Number(match[1])
  if (!Number.isFinite(count) || count <= 0) return null
  const u = match[2].toLowerCase()
  const unit: 'day' | 'week' | 'month' =
    u.startsWith('day') || u === 'din'
      ? 'day'
      : u.startsWith('week') || u.startsWith('haft')
        ? 'week'
        : 'month'
  return { count, unit }
}

const ESSENTIAL_KEYWORDS =
  /\b(essential\w*|transport|bus|metro|auto|rickshaw|train|commute|rent|kiraya|bill\w*|recharge|data|mess|tiffin|grocery|groceries|medicine|fee\w*|exam|tuition|petrol|fuel|khana|travel)\b/i

const NO_ESSENTIALS_KEYWORDS =
  /\b(no\s+(?:upcoming\s+)?essentials?|none|nothing\s+upcoming|0\s+essentials?|zero\s+essentials?|koi\s+kharcha\s+nahi|kuch\s+nahi)\b/i

const SOCIAL_KEYWORDS =
  /\b(friends|go\s+out|hang\s*out|hangout|party|movie|dinner|cafe|coffee|outing|dost\w*|bahar|treat|concert)\b/i

const EDUCATION_KEYWORDS =
  /\b(what\s+is|explain|how\s+does|meaning\s+of|difference\s+between|50[\s/-]*30[\s/-]*20|emergency\s+fund|inflation|compound\s+interest|needs\s+vs\s+wants|samjhao|kya\s+hota\s+hai)\b/i

/**
 * Updates structured conversation memory from the latest user turn while preserving
 * previously shared facts and detecting contradictory updates cleanly.
 */
export function updateMemoryFromMessage(
  prev: ConversationMemoryState,
  rawMessage: string,
  explicitStarterIntent?: PipIntent
): ConversationMemoryState {
  const next: ConversationMemoryState = {
    ...prev,
    askedQuestions: [...prev.askedQuestions],
    selectedScenarios: [...prev.selectedScenarios],
    contradictionNote: null,
    turnCount: prev.turnCount + 1,
  }

  const detectedLang = detectLanguage(rawMessage)
  if (detectedLang !== 'en' || prev.turnCount === 0) {
    next.language = detectedLang
  }

  const norm = normalizeFinancialText(rawMessage)
  const lower = norm.toLowerCase()
  const nums = extractPositiveNumbers(norm)
  const timeframe = extractTimeframe(norm)

  // Track percentage if mentioned (e.g. "spend 30%" or "40%")
  const pctMatch = norm.match(/(\d{1,3})\s*%/)
  if (pctMatch) {
    const pct = Number(pctMatch[1])
    if (Number.isFinite(pct) && pct >= 0 && pct <= 100) {
      next.preferredSpendPercent = pct
    }
  }

  if (timeframe) {
    next.timeframeCount = timeframe.count
    next.timeframeUnit = timeframe.unit
  }

  if (/\b(save|saving|savings|bacha\w*)\b/i.test(lower)) {
    next.wantsToSave = true
  }

  if (SOCIAL_KEYWORDS.test(lower)) {
    next.socialOrDiscretionaryContext = 'outing with friends'
  }

  // Detect income / allowance timing
  const incomeTimingMatch = lower.match(
    /\b(next\s+week|next\s+month|end\s+of\s+month|every\s+month|freelance|irregular|part[\s-]?time|allowance\s+in\s+\d+\s+\w+|agale?\s+mahine|agale?\s+hafte)\b/i
  )
  if (incomeTimingMatch) {
    next.incomeTiming = incomeTimingMatch[0]
  }

  // Intent inference (purpose-based, not single keyword matching)
  if (explicitStarterIntent) {
    next.activeIntent = explicitStarterIntent
  } else if (EDUCATION_KEYWORDS.test(lower)) {
    next.activeIntent = 'education'
  } else if (
    /\b(unexpected|emergency|repair|broken|phone\s+broke|medical|doctor|fine|sudden|achanak)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'unexpected_expense'
  } else if (
    /\b(irregular|freelance|inconsistent|varies|some\s+months|variable\s+income|gig)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'irregular_income'
  } else if (
    /\b(afford|should\s+i\s+buy|can\s+i\s+buy|worth\s+buying|kharid\w*|le\s+lu|le\s+loon)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'affordability'
  } else if (
    /\b(split|spend\s+or\s+save|spend\s+vs\s+save|friends|go\s+out|hang\s*out|outing|dost\w*|bahar|pocket\s+money|kitna\s+bacha\w*|kitna\s+kharch\w*)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'spend_save'
  } else if (
    /\b(goal|goals|save\s+for|save\s+(?:rupees\s*)?\d+|target|savings\s+plan|reach\s+my\s+saving|bachana\s+hai|collect)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'savings_goal'
  } else if (
    /\b((?:build|make|create|plan|set)\s+(?:a\s+)?(?:monthly\s+)?budget|monthly\s+budget|budget\s+(?:plan|of|for|banana)|allocate|50\/30\/20|plan\s+my\s+month)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'budget_builder'
  } else if (
    /\b(my\s+spending|where\s+is\s+my\s+money|spending\s+summary|over\s+budget|overspent|zyada\s+kharch|kaha\s+gaya)\b/i.test(
      lower
    )
  ) {
    next.activeIntent = 'spending_review'
  } else if (!next.activeIntent) {
    next.activeIntent = 'talk'
  }

  // Handle "no essentials" answer cleanly
  if (NO_ESSENTIALS_KEYWORDS.test(lower)) {
    next.upcomingEssentials = 0
    next.essentialLabel = 'none'
  }

  // Contextual numeric extraction based on wording & conversation state
  const filterOutTimeframeNum = (arr: number[]): number[] => {
    if (!timeframe) return arr
    let removed = false
    return arr.filter((n) => {
      if (!removed && n === timeframe.count) {
        removed = true
        return false
      }
      return true
    })
  }
  const moneyNums = filterOutTimeframeNum(nums)

  // Explicit essentials extraction (e.g. "150 for transport", "200 transport", "transport is 150", "auto ka 150")
  const essMatchBefore = norm.match(
    /(\d+(?:\.\d{1,2})?)\s*(?:rupees\s*)?(?:is\s+)?(?:required\s+|needed\s+)?(?:(?:for|on|in|ka|ke|ki)\s+)?(transport|bus|metro|auto|rickshaw|rent|kiraya|essentials?|bills?|travel|recharge|food|mess|books?|medicine|fees?|commute)/i
  )
  const essMatchAfter = norm.match(
    /(transport|bus|metro|auto|rickshaw|rent|kiraya|essentials?|bills?|travel|recharge|mess|medicine|fees?|commute)\s*(?:is|will\s+cost|costs?|needs?|takes?|ka|ke|ki|:|=|\s+of)?\s*(?:rupees\s*)?(\d+(?:\.\d{1,2})?)/i
  )

  let capturedEssentialAmount: number | null = null
  if (essMatchBefore) {
    capturedEssentialAmount = Number(essMatchBefore[1])
    next.essentialLabel = essMatchBefore[2].toLowerCase()
  } else if (essMatchAfter) {
    capturedEssentialAmount = Number(essMatchAfter[2])
    next.essentialLabel = essMatchAfter[1].toLowerCase()
  } else if (
    ESSENTIAL_KEYWORDS.test(lower) &&
    moneyNums.length === 1 &&
    prev.availableFunds !== null &&
    prev.upcomingEssentials === null
  ) {
    capturedEssentialAmount = moneyNums[0]
    const kw = lower.match(ESSENTIAL_KEYWORDS)
    next.essentialLabel = kw ? kw[0] : 'essentials'
  }

  if (capturedEssentialAmount !== null && Number.isFinite(capturedEssentialAmount)) {
    if (
      prev.upcomingEssentials !== null &&
      prev.upcomingEssentials !== capturedEssentialAmount
    ) {
      next.contradictionNote = `Updated upcoming essentials from ₹${prev.upcomingEssentials} to ₹${capturedEssentialAmount}.`
    }
    next.upcomingEssentials = capturedEssentialAmount
  }

  // Explicit "I have X" / "mere paas X" available funds extraction
  const haveMatch = norm.match(
    /(?:i\s+have|got|have|with|available|pocket\s+money\s+of|mere\s+paas|mere\s+pas|paas)\s*(?:about\s+|around\s+|only\s+)?(?:rupees\s*)?(\d+(?:\.\d{1,2})?)/i
  )
  if (haveMatch) {
    const val = Number(haveMatch[1])
    if (Number.isFinite(val) && val > 0) {
      if (prev.availableFunds !== null && prev.availableFunds !== val) {
        next.contradictionNote = `Updated available funds from ₹${prev.availableFunds} to ₹${val}.`
      }
      next.availableFunds = val
    }
  }

  // Explicit "spend X instead" override inside spend_save flow
  const spendOverride = norm.match(
    /(?:spend|kharch)\s*(?:only\s+|around\s+)?(?:rupees\s*)?(\d+(?:\.\d{1,2})?)/i
  )
  if (
    spendOverride &&
    next.availableFunds !== null &&
    next.upcomingEssentials !== null &&
    next.availableFunds > next.upcomingEssentials
  ) {
    const wantedSpend = Number(spendOverride[1])
    const disc = next.availableFunds - next.upcomingEssentials
    if (Number.isFinite(wantedSpend) && wantedSpend >= 0 && disc > 0) {
      next.preferredSpendPercent = Math.min(
        100,
        Math.max(0, Math.round((wantedSpend / disc) * 100))
      )
    }
  }

  // Intent-specific numeric slot filling (only for numbers not already consumed as essentials)
  const remainingNums =
    capturedEssentialAmount !== null
      ? moneyNums.filter((n, idx) => !(n === capturedEssentialAmount && idx === moneyNums.indexOf(capturedEssentialAmount)))
      : moneyNums

  if (next.activeIntent === 'spend_save') {
    if (next.availableFunds === null && remainingNums.length >= 1) {
      next.availableFunds = remainingNums[0]
      if (next.upcomingEssentials === null && remainingNums.length >= 2) {
        next.upcomingEssentials = remainingNums[1]
      }
    } else if (
      next.availableFunds !== null &&
      next.upcomingEssentials === null &&
      prev.askedQuestions.includes('ask_essentials') &&
      remainingNums.length === 1
    ) {
      next.upcomingEssentials = remainingNums[0]
    }
  } else if (next.activeIntent === 'affordability') {
    const costMatch = norm.match(
      /(?:costs?|price\s+is|worth|for|buy\s+\w+\s+for|afford)\s*(?:a\s+|an\s+|the\s+)?(?:rupees\s*)?(\d+(?:\.\d{1,2})?)/i
    )
    if (costMatch) {
      next.purchasePrice = Number(costMatch[1])
    } else if (next.purchasePrice === null && remainingNums.length >= 1) {
      next.purchasePrice = remainingNums[0]
      if (next.availableFunds === null && remainingNums.length >= 2) {
        next.availableFunds = remainingNums[1]
      }
    } else if (
      next.purchasePrice !== null &&
      next.availableFunds === null &&
      remainingNums.length >= 1
    ) {
      next.availableFunds = remainingNums[0]
    }
  } else if (next.activeIntent === 'savings_goal') {
    const alreadySavedMatch = norm.match(
      /(?:already\s+saved|have\s+saved|saved\s+so\s+far)\s*(?:rupees\s*)?(\d+(?:\.\d{1,2})?)/i
    )
    if (alreadySavedMatch) {
      next.currentSaved = Number(alreadySavedMatch[1])
    }
    if (next.savingsTarget === null && remainingNums.length >= 1) {
      next.savingsTarget = remainingNums[0]
      if (next.currentSaved === null && remainingNums.length >= 2) {
        next.currentSaved = remainingNums[1]
      }
    } else if (
      next.savingsTarget !== null &&
      remainingNums.length >= 1 &&
      !alreadySavedMatch &&
      prev.askedQuestions.includes('ask_goal_details')
    ) {
      next.currentSaved = remainingNums[0]
    }
  } else if (next.activeIntent === 'budget_builder') {
    if (remainingNums.length >= 1) {
      const val = remainingNums[0]
      if (
        prev.monthlyBudgetMentioned !== null &&
        prev.monthlyBudgetMentioned !== val
      ) {
        next.contradictionNote = `Updated target monthly budget from ₹${prev.monthlyBudgetMentioned} to ₹${val}.`
      }
      next.monthlyBudgetMentioned = val
    }
  } else if (next.activeIntent === 'unexpected_expense') {
    if (next.purchasePrice === null && remainingNums.length >= 1) {
      next.purchasePrice = remainingNums[0]
      if (next.availableFunds === null && remainingNums.length >= 2) {
        next.availableFunds = remainingNums[1]
      }
    }
  }

  // If both available funds and upcoming essentials were given during a general message,
  // elevate to spend_save automatically so the user gets an immediate split/deficit check.
  if (
    next.activeIntent === 'talk' &&
    next.availableFunds !== null &&
    next.upcomingEssentials !== null
  ) {
    next.activeIntent = 'spend_save'
  }

  return next
}

/**
 * Produces a concise, anonymized memory block for LLM prompts so multi-turn context stays
 * compact within small 2K–4K token context windows.
 */
export function buildCompactMemorySummary(mem: ConversationMemoryState): string {
  const parts: string[] = []
  if (mem.activeIntent) parts.push(`intent=${mem.activeIntent}`)
  if (mem.language !== 'en') parts.push(`language=${mem.language}`)
  if (mem.availableFunds !== null) parts.push(`availableFunds=₹${mem.availableFunds}`)
  if (mem.upcomingEssentials !== null) {
    parts.push(
      `upcomingEssentials=₹${mem.upcomingEssentials}${mem.essentialLabel ? ` (${mem.essentialLabel})` : ''}`
    )
  }
  if (mem.purchasePrice !== null) parts.push(`purchasePrice=₹${mem.purchasePrice}`)
  if (mem.savingsTarget !== null) parts.push(`savingsTarget=₹${mem.savingsTarget}`)
  if (mem.currentSaved !== null) parts.push(`currentSaved=₹${mem.currentSaved}`)
  if (mem.timeframeCount !== null && mem.timeframeUnit) {
    parts.push(`timeframe=${mem.timeframeCount} ${mem.timeframeUnit}(s)`)
  }
  if (mem.monthlyBudgetMentioned !== null) {
    parts.push(`monthlyBudgetMentioned=₹${mem.monthlyBudgetMentioned}`)
  }
  if (mem.incomeTiming) parts.push(`incomeTiming=${mem.incomeTiming}`)
  if (mem.preferredSpendPercent !== null) {
    parts.push(`preferredSpendPercent=${mem.preferredSpendPercent}%`)
  }
  if (mem.askedQuestions.length > 0) {
    parts.push(`alreadyAsked=[${mem.askedQuestions.join(',')}]`)
  }
  return parts.length > 0 ? parts.join('; ') : 'none'
}
