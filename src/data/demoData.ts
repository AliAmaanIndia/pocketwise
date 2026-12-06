import { Category, Expense, PocketWiseState } from '../types'

export const CATEGORIES: Category[] = ['Food', 'Travel', 'Shopping', 'Other']

export const CATEGORY_META: Record<
  Category,
  {
    color: string
    bgSoft: string
    text: string
    border: string
    barClass: string
    examples: string
  }
> = {
  Food: {
    color: '#E59A1A', // warm golden yellow
    bgSoft: 'bg-[#FFD98E]/65',
    text: 'text-[#402D00]',
    border: 'border-[#F2C36B]',
    barClass: 'bg-[#E59A1A]',
    examples: 'Canteen, chai, snacks, mess',
  },
  Travel: {
    color: '#4B82C3', // soft sky blue
    bgSoft: 'bg-[#A8C6EA]/60',
    text: 'text-[#11324F]',
    border: 'border-[#8EB2DE]',
    barClass: 'bg-[#4B82C3]',
    examples: 'Metro, auto, bus pass',
  },
  Shopping: {
    color: '#7B5FD3', // soft lavender ink
    bgSoft: 'bg-[#DCD0FF]/70',
    text: 'text-[#1E1539]',
    border: 'border-[#C5B3FF]',
    barClass: 'bg-[#7B5FD3]',
    examples: 'Stationery, books, clothes',
  },
  Other: {
    color: '#367E50', // primary forest green
    bgSoft: 'bg-[#B9EBC5]/70',
    text: 'text-[#07381E]',
    border: 'border-[#9ADCA9]',
    barClass: 'bg-[#367E50]',
    examples: 'Data recharge, printouts',
  },
}

export const DEMO_EXPENSES: Expense[] = [
  {
    id: 'demo-food-1',
    amount: 350,
    category: 'Food',
    note: 'Canteen lunch & cold coffee',
    date: '2026-11-19',
    isDemo: true,
  },
  {
    id: 'demo-travel-1',
    amount: 400,
    category: 'Travel',
    note: 'Metro card recharge (UPI)',
    date: '2026-11-18',
    isDemo: true,
  },
  {
    id: 'demo-food-2',
    amount: 250,
    category: 'Food',
    note: 'Maggi, samosa & chai with friends',
    date: '2026-11-17',
    isDemo: true,
  },
  {
    id: 'demo-shopping-1',
    amount: 500,
    category: 'Shopping',
    note: 'Physics lab manual & stationery',
    date: '2026-11-15',
    isDemo: true,
  },
  {
    id: 'demo-travel-2',
    amount: 250,
    category: 'Travel',
    note: 'Auto fare to coaching classes',
    date: '2026-11-14',
    isDemo: true,
  },
  {
    id: 'demo-food-3',
    amount: 500,
    category: 'Food',
    note: 'Extra tiffin & evening snacks',
    date: '2026-11-12',
    isDemo: true,
  },
  {
    id: 'demo-other-1',
    amount: 300,
    category: 'Other',
    note: 'Photocopy notes & mobile data pack',
    date: '2026-11-11',
    isDemo: true,
  },
]

export const INITIAL_DEMO_STATE: PocketWiseState = {
  monthlyBudget: 5000,
  savingsGoal: 1000,
  expenses: DEMO_EXPENSES,
  isUsingDemoBudget: true,
}
