import {
  LayoutDashboard,
  PieChart,
  PlusCircle,
  Wallet,
} from 'lucide-react'
import { Screen } from '../types'

interface NavbarProps {
  currentScreen: Screen
  onNavigate: (screen: Screen) => void
}

const NAV_ITEMS: { id: Screen; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'add-expense',
    label: 'Add Expense',
    shortLabel: 'Add',
    icon: PlusCircle,
  },
  {
    id: 'insights',
    label: 'Spending Insights',
    shortLabel: 'Insights',
    icon: PieChart,
  },
]

export function Navbar({ currentScreen, onNavigate }: NavbarProps) {
  return (
    <>
      {/* Top header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="PocketWise Home"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-sm">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                Pocket<span className="text-teal-600">Wise</span>
              </span>
              <span className="block text-[11px] font-medium text-slate-500 leading-tight">
                Student Money Companion
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1.5 sm:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = currentScreen === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = currentScreen === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  active
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
