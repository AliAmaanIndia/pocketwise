import { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { PipCharacter } from './pip/PipCharacter'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="pt-safe pb-safe min-h-[100dvh] bg-[#FFF9F0] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header with Pip */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl border-[1.5px] border-[#9ADCA9] bg-[#B9EBC5] shadow-[0_6px_18px_rgba(38,59,48,0.08)]">
            <PipCharacter expression="waving" size="sm" animateFloat />
          </div>
          <span className="mt-3 font-display text-2xl font-bold tracking-tight text-[#263B30]">
            Pocket<span className="text-[#367E50]">Wise</span>{' '}
            <span className="rounded-full bg-[#DCD0FF] px-2.5 py-0.5 align-middle text-xs font-semibold text-[#1E1539]">
              Play
            </span>
          </span>
          <span className="mt-0.5 text-xs text-[#4D6357]">
            Calm, playful student money companion
          </span>
        </div>

        {/* Auth Card */}
        <section
          aria-labelledby="auth-screen-title"
          className="play-card p-6 sm:p-7"
        >
          <div className="mb-6">
            <h1
              id="auth-screen-title"
              className="font-display text-2xl font-bold tracking-tight text-[#263B30]"
            >
              {title}
            </h1>
            <p className="mt-1 text-sm text-[#4D6357]">{subtitle}</p>
          </div>

          {children}
        </section>

        {footer && (
          <div className="text-center text-sm text-[#4D6357]">{footer}</div>
        )}

        {/* Data safety note */}
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E3EBDF] bg-[#F6F0E7] px-4 py-3 text-center text-xs text-[#4D6357]">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[#367E50]"
            aria-hidden="true"
          />
          <span>
            Secured by Supabase Auth &amp; Row Level Security. Your data stays
            private to your account.
          </span>
        </div>
      </div>
    </div>
  )
}
