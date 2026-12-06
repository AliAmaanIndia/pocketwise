import { memo } from 'react'
import {
  Home,
  Loader2,
  LogOut,
  Plus,
  ReceiptText,
  Sparkles,
  UserCircle2,
} from 'lucide-react'
import { Screen } from '../types'
import { PipCharacter } from './pip/PipCharacter'

interface NavbarProps {
  currentScreen: Screen
  displayName?: string
  isLoggingOut?: boolean
  onNavigate: (screen: Screen) => void
  onLogout: () => void
}

const PRIMARY_NAV: {
  id: Screen
  label: string
  shortLabel: string
  icon: typeof Home
  isCenterAction?: boolean
}[] = [
  { id: 'dashboard', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'activity', label: 'Activity', shortLabel: 'Activity', icon: ReceiptText },
  {
    id: 'add-expense',
    label: 'Add Expense',
    shortLabel: 'Add',
    icon: Plus,
    isCenterAction: true,
  },
  { id: 'ask-pip', label: 'Ask Pip', shortLabel: 'Ask Pip', icon: Sparkles },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle2 },
]

function isTabActive(current: Screen, tabId: Screen): boolean {
  if (current === tabId) return true
  if (
    tabId === 'dashboard' &&
    (current === 'budgets' || current === 'savings-goals' || current === 'insights')
  ) {
    return false
  }
  return false
}

export const Navbar = memo(function Navbar({
  currentScreen,
  displayName,
  isLoggingOut = false,
  onNavigate,
  onLogout,
}: NavbarProps) {
  return (
    <>
      {/* Top sticky header */}
      <header className="mobile-sticky-header pt-safe sticky top-0 z-30 border-b border-[#E3EBDF] bg-[#FFF9F0] sm:bg-[#FFF9F0]/95 sm:backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 rounded-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
            aria-label="PocketWise Play Home"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#9ADCA9] bg-[#B9EBC5] shadow-xs">
              <PipCharacter expression="happy" size="xs" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-lg font-bold leading-tight tracking-tight text-[#263B30]">
                Pocket<span className="text-[#367E50]">Wise</span>{' '}
                <span className="rounded-full bg-[#DCD0FF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1E1539]">
                  Play
                </span>
              </span>
              <span className="block truncate text-[11px] text-[#4D6357]">
                {displayName ? `Hi, ${displayName}` : 'Personal Finance Companion'}
              </span>
            </div>
          </button>

          {/* Desktop Navigation + Logout */}
          <div className="hidden items-center gap-1.5 sm:flex">
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-1"
            >
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon
                const active = isTabActive(currentScreen, item.id)
                if (item.isCenterAction) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className="play-btn-primary mx-1 inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 font-display text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
                    >
                      <Icon className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                      {item.shortLabel}
                    </button>
                  )
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 font-display text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] ${
                      active
                        ? 'bg-[#B9EBC5] text-[#07381E]'
                        : 'text-[#4D6357] hover:bg-[#EEF2EB] hover:text-[#263B30]'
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
              className="ml-1 inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D0E8D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#4D6357] transition-colors hover:border-[#FFB8A9] hover:bg-[#FFF0EE] hover:text-[#BA1A1A] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BA1A1A]"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Log Out
            </button>
          </div>

          {/* Mobile Quick Ask Pip / Logout Header Action */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              aria-label="Log out"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D0E8D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#4D6357] hover:border-[#FFB8A9] hover:bg-[#FFF0EE] hover:text-[#BA1A1A] disabled:opacity-60"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile 5-Destination Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-bottom-nav pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E3EBDF] bg-[#FFF9F0] shadow-[0_-4px_16px_rgba(38,59,48,0.06)] sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1.5 pb-1.5 pt-1.5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon
            const active = isTabActive(currentScreen, item.id)

            if (item.isCenterAction) {
              return (
                <div key={item.id} className="flex flex-col items-center justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-label="Add Expense"
                    aria-current={active ? 'page' : undefined}
                    className="play-btn-primary -mt-4 flex h-13 w-13 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50]"
                  >
                    <Icon className="h-6 w-6 stroke-[2.75]" aria-hidden="true" />
                  </button>
                  <span
                    className={`mt-1 text-[11px] font-semibold ${
                      active ? 'text-[#367E50]' : 'text-[#4D6357]'
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </div>
              )
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] ${
                  active
                    ? 'bg-[#B9EBC5]/75 text-[#07381E]'
                    : 'text-[#4D6357] hover:text-[#263B30]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
})
