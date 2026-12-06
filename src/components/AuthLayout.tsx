import { ReactNode } from 'react'
import { ShieldCheck, Wallet } from 'lucide-react'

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
    <div className="pt-safe pb-safe min-h-[100dvh] bg-gradient-to-b from-slate-50 via-slate-50 to-teal-50/40 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-teal-700 text-white shadow-md">
            <Wallet className="h-6 w-6" aria-hidden="true" />
          </div>
          <span className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
            Pocket<span className="text-teal-600">Wise</span>
          </span>
          <span className="text-xs font-medium text-slate-500">
            Student Personal Finance Companion
          </span>
        </div>

        {/* Auth Card */}
        <section
          aria-labelledby="auth-screen-title"
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7"
        >
          <div className="mb-6">
            <h1
              id="auth-screen-title"
              className="text-xl font-extrabold tracking-tight text-slate-900"
            >
              {title}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>

          {children}
        </section>

        {footer && <div className="text-center text-sm text-slate-600">{footer}</div>}

        {/* Data safety note */}
        <div className="flex items-center justify-center gap-2 text-center text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
          <span>
            Secured by Supabase Auth. Your device-local expenses remain safe and untouched.
          </span>
        </div>
      </div>
    </div>
  )
}
