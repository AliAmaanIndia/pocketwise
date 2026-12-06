import { memo } from 'react'
import {
  LayoutDashboard,
  Loader2,
  LogOut,
  PieChart,
  PlusCircle,
  UserCircle2,
  Wallet,
} from 'lucide-react'
import { Screen } from '../types'

interface NavbarProps {
  currentScreen: Screen
  displayName?: string
  isLoggingOut?: boolean
  onNavigate: (screen: Screen) => void
  onLogout: () => void
}

const NAV_ITEMS: {
  id: Screen
  label: string
  shortLabel: string
  icon: typeof LayoutDashboard
}[] = [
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
    label: 'Insights',
    shortLabel: 'Insights',
    icon: PieChart,
  },
  {
    id: 'profile',
    label: 'Profile',
    shortLabel: 'Profile',
    icon: UserCircle2,
  },
]

export const Navbar = memo(function Navbar({
  currentScreen,
  displayName,
  isLoggingOut = false,
  onNavigate,
  onLogout,
}: NavbarProps) {
  return (
    <>
      {/* Top header */}
      <header className="mobile-sticky-header pt-safe sticky top-0 z-30 border-b border-slate-200/90 bg-white sm:bg-white/95 sm:backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="PocketWise Home"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-sm">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                Pocket<span className="text-teal-600">Wise</span>
              </span>
              <span className="block truncate text-[11px] font-medium text-slate-500 leading-tight">
                {displayName ? `Hi, ${displayName}` : 'Student Money Companion'}
              </span>
            </div>
          </button>

          {/* Desktop Navigation + Logout */}
          <div className="hidden items-center gap-1.5 sm:flex">
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-1"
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
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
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

            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              aria-label="Log out"
              className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Log Out
            </button>
          </div>

          {/* Mobile Quick Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            disabled={isLoggingOut}
            aria-label="Log out"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 sm:hidden"
          >
            {isLoggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Log Out
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-bottom-nav pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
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
})
