import { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { PipCharacter, PipExpression } from '../pip/PipCharacter'

export type PlayButtonVariant = 'primary' | 'secondary' | 'soft' | 'danger' | 'ghost'
export type PlayButtonSize = 'sm' | 'md' | 'lg'

interface PlayButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PlayButtonVariant
  size?: PlayButtonSize
  loading?: boolean
  icon?: ReactNode
  fullWidth?: boolean
}

const BUTTON_VARIANTS: Record<PlayButtonVariant, string> = {
  primary: 'play-btn-primary',
  secondary: 'play-btn-secondary',
  soft: 'bg-[#B9EBC5] text-[#07381E] border border-[#9ADCA9] hover:bg-[#a9e4b7]',
  danger: 'play-btn-danger',
  ghost: 'bg-transparent text-[#263B30] hover:bg-[#EEF2EB]',
}

const BUTTON_SIZES: Record<PlayButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-2 text-xs rounded-full',
  md: 'min-h-[44px] px-5 py-2.5 text-sm rounded-full',
  lg: 'min-h-[50px] px-6 py-3 text-base rounded-full',
}

export function PlayButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  className = '',
  disabled,
  children,
  ...rest
}: PlayButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-display font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F0] disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  )
}

export type PlayTone =
  | 'white'
  | 'cream'
  | 'mint'
  | 'lavender'
  | 'yellow'
  | 'peach'
  | 'sky'

const CARD_TONES: Record<PlayTone, string> = {
  white: 'bg-white border-[#E3EBDF] text-[#263B30]',
  cream: 'bg-[#F6F0E7] border-[#E7E2D9] text-[#263B30]',
  mint: 'bg-[#B9EBC5] border-[#9ADCA9] text-[#07381E]',
  lavender: 'bg-[#DCD0FF] border-[#C5B3FF] text-[#1E1539]',
  yellow: 'bg-[#FFD98E] border-[#F2C36B] text-[#402D00]',
  peach: 'bg-[#FFB8A9] border-[#F59C89] text-[#350F08]',
  sky: 'bg-[#A8C6EA] border-[#8EB2DE] text-[#11324F]',
}

interface PlayCardProps {
  tone?: PlayTone
  className?: string
  children: ReactNode
}

export function PlayCard({
  tone = 'white',
  className = '',
  children,
}: PlayCardProps) {
  return (
    <div
      className={`rounded-3xl border-[1.5px] p-5 shadow-[0_6px_20px_rgba(38,59,48,0.06)] ${CARD_TONES[tone]} ${className}`}
    >
      {children}
    </div>
  )
}

interface PlayProgressBarProps {
  percent: number
  tone?: 'primary' | 'warning' | 'danger' | 'lavender'
  label?: string
  className?: string
}

const BAR_COLORS = {
  primary: 'bg-[#367E50]',
  warning: 'bg-[#C98A1A]',
  danger: 'bg-[#BA1A1A]',
  lavender: 'bg-[#6F52C8]',
}

export function PlayProgressBar({
  percent,
  tone = 'primary',
  label,
  className = '',
}: PlayProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  return (
    <div
      className={`h-3 w-full overflow-hidden rounded-full bg-[#E7E2D9] ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${BAR_COLORS[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

interface PlayEmptyStateProps {
  expression?: PipExpression
  title: string
  description: string
  action?: ReactNode
}

export function PlayEmptyState({
  expression = 'curious',
  title,
  description,
  action,
}: PlayEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-[1.5px] border-dashed border-[#D0E8D8] bg-white px-5 py-8 text-center">
      <PipCharacter expression={expression} size="md" />
      <h3 className="mt-3 font-display text-lg font-semibold text-[#263B30]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#4D6357]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function PlaySkeleton({ className = 'h-24 w-full' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-3xl bg-[#E7E2D9]/80 ${className}`}
    />
  )
}
