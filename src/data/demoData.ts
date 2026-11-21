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
    color: '#0d9488', // teal-600
    bgSoft: 'bg-teal-50',
    text: 'text-teal-800',
    border: 'border-teal-200',
    barClass: 'bg-teal-600',
    examples: 'Canteen, chai, snacks, mess',
  },
  Travel: {
    color: '#1e3a8a', // blue-900 / navy
    bgSoft: 'bg-blue-50',
    text: 'text-blue-900',
    border: 'border-blue-200',
    barClass: 'bg-blue-800',
    examples: 'Metro, auto, bus pass',
  },
  Shopping: {
    color: '#0284c7', // sky-600
    bgSoft: 'bg-sky-50',
    text: 'text-sky-800',
    border: 'border-sky-200',
    barClass: 'bg-sky-600',
    examples: 'Stationery, books, clothes',
  },
  Other: {
    color: '#475569', // slate-600
    bgSoft: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    barClass: 'bg-slate-600',
    examples: 'Data recharge, printouts',
  },
}

/**
 * Reconciles exactly to the YIIC Week 2 specification:
 * Monthly Budget: ₹5,000
 * Savings Goal:   ₹1,000
 * Total Spent:    ₹2,550 (Food ₹1,100 + Travel ₹650 + Shopping ₹500 + Other ₹300)
 * Remaining:      ₹2,450
 */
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
