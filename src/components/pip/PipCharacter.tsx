import { memo, useState } from 'react'

export type PipExpression =
  | 'happy'
  | 'thinking'
  | 'curious'
  | 'celebrating'
  | 'listening'
  | 'encouraging'
  | 'waving'
  | 'sleeping'
  | 'explaining'

export type PipSize = 'xs' | 'sm' | 'md' | 'lg'

interface PipCharacterProps {
  expression?: PipExpression
  size?: PipSize
  interactive?: boolean
  animateFloat?: boolean
  className?: string
  ariaLabel?: string
  onTap?: () => void
}

const SIZE_PX: Record<PipSize, number> = {
  xs: 40,
  sm: 64,
  md: 96,
  lg: 132,
}

const EXPRESSION_LABELS: Record<PipExpression, string> = {
  happy: 'Pip smiling happily',
  thinking: 'Pip thinking carefully',
  curious: 'Pip looking curious',
  celebrating: 'Pip celebrating with joy',
  listening: 'Pip listening attentively',
  encouraging: 'Pip cheering you on',
  waving: 'Pip waving hello',
  sleeping: 'Pip resting peacefully',
  explaining: 'Pip explaining an idea',
}

export const PipCharacter = memo(function PipCharacter({
  expression = 'happy',
  size = 'md',
  interactive = false,
  animateFloat = false,
  className = '',
  ariaLabel,
  onTap,
}: PipCharacterProps) {
  const [bouncing, setBouncing] = useState(false)
  const dimension = SIZE_PX[size]
  const label = ariaLabel ?? EXPRESSION_LABELS[expression]

  const handleTap = () => {
    if (!interactive && !onTap) return
    setBouncing(false)
    window.requestAnimationFrame(() => {
      setBouncing(true)
    })
    onTap?.()
  }

  const shouldBlink =
    expression !== 'sleeping' &&
    expression !== 'celebrating' &&
    expression !== 'encouraging'

  const svgContent = (
    <svg
      width={dimension}
      height={dimension}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={interactive ? undefined : 'img'}
      aria-label={interactive ? undefined : label}
      aria-hidden={interactive ? 'true' : undefined}
      className={`select-none ${animateFloat && !bouncing ? 'pip-float' : ''} ${
        bouncing ? 'pip-tap-bounce' : ''
      }`}
      onAnimationEnd={() => setBouncing(false)}
    >
      {/* Soft ground shadow */}
      <ellipse cx="60" cy="109" rx="28" ry="5.5" fill="#263B30" fillOpacity="0.12" />

      {/* Celebratory sparkles */}
      {expression === 'celebrating' && (
        <g>
          <path
            d="M17 30L19.5 23L22 30L29 32.5L22 35L19.5 42L17 35L10 32.5L17 30Z"
            fill="#FFD98E"
            stroke="#263B30"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="103" cy="27" r="4" fill="#FFB8A9" stroke="#263B30" strokeWidth="1.5" />
          <circle cx="96" cy="43" r="2.6" fill="#DCD0FF" stroke="#263B30" strokeWidth="1.3" />
          <circle cx="23" cy="47" r="2.5" fill="#A8C6EA" stroke="#263B30" strokeWidth="1.3" />
        </g>
      )}

      {/* Thinking bubble */}
      {expression === 'thinking' && (
        <g>
          <circle cx="95" cy="36" r="3.2" fill="#FFFFFF" stroke="#263B30" strokeWidth="1.8" />
          <circle cx="104" cy="25" r="6" fill="#FFFFFF" stroke="#263B30" strokeWidth="1.8" />
        </g>
      )}

      {/* Curious question mark */}
      {expression === 'curious' && (
        <g>
          <path
            d="M96 22C96 17.5 103 17 103 21.8C103 24.5 99.5 25.5 99.5 28.5"
            stroke="#367E50"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="99.5" cy="33" r="1.7" fill="#367E50" />
        </g>
      )}

      {/* Sleeping Zzz */}
      {expression === 'sleeping' && (
        <g stroke="#4D6357" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M90 34H97L90 41H97" />
          <path d="M99 23H108L99 31H108" />
        </g>
      )}

      {/* Explaining mini idea bulb / sparkle */}
      {expression === 'explaining' && (
        <g>
          <circle cx="101" cy="32" r="7" fill="#FFD98E" stroke="#263B30" strokeWidth="1.8" />
          <path d="M98.5 39H103.5" stroke="#263B30" strokeWidth="2" strokeLinecap="round" />
          <path d="M101 21V18" stroke="#367E50" strokeWidth="2" strokeLinecap="round" />
          <path d="M110 25L112.5 23.5" stroke="#367E50" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* Sprout Stem & Two Leaves */}
      <g
        transform={
          expression === 'curious'
            ? 'rotate(7 60 32)'
            : expression === 'sleeping'
              ? 'rotate(-6 60 32)'
              : undefined
        }
      >
        <path
          d="M60 36C60 28 60 24 60 20"
          stroke="#263B30"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Left Leaf */}
        <path
          d="M60 25C52 13 38 15 39 24C40 31 52 32 60 27Z"
          fill="#58A86C"
          stroke="#263B30"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Right Leaf */}
        <path
          d="M60 24C67 11 82 14 80 23C79 30 68 31 60 26Z"
          fill="#367E50"
          stroke="#263B30"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </g>

      {/* Left Arm */}
      {expression === 'waving' ? (
        <path
          d="M27 66C15 58 13 45 20 42C26 40 30 50 32 58"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : expression === 'celebrating' || expression === 'encouraging' ? (
        <path
          d="M27 66C15 58 14 48 21 45C27 43 31 52 33 59"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M28 69C19 72 18 81 24 83C29 85 33 80 34 75"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Right Arm */}
      {expression === 'celebrating' ? (
        <path
          d="M93 66C105 58 106 48 99 45C93 43 89 52 87 59"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : expression === 'explaining' ? (
        <path
          d="M92 67C102 62 106 54 101 50C96 47 90 54 88 61"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : expression === 'thinking' ? (
        <path
          d="M91 74C98 76 96 85 88 83C83 82 78 79 75 76"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M92 69C101 72 102 81 96 83C91 85 87 80 86 75"
          fill="#B9EBC5"
          stroke="#263B30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Stubby Feet */}
      <ellipse
        cx="46"
        cy="101"
        rx="8.5"
        ry="5.5"
        fill="#A4DFB3"
        stroke="#263B30"
        strokeWidth="2.8"
      />
      <ellipse
        cx="74"
        cy="101"
        rx="8.5"
        ry="5.5"
        fill="#A4DFB3"
        stroke="#263B30"
        strokeWidth="2.8"
      />

      {/* Chubby Pear-Shaped Sprout Body */}
      <path
        d="M60 35C79 35 93 49 94 69C95 88 81 101 60 101C39 101 25 88 26 69C27 49 41 35 60 35Z"
        fill="#B9EBC5"
        stroke="#263B30"
        strokeWidth="3.2"
      />

      {/* Soft Belly Highlight */}
      <ellipse cx="60" cy="83" rx="20" ry="12" fill="#D4F5DC" fillOpacity="0.85" />
      <ellipse
        cx="44"
        cy="48"
        rx="6"
        ry="3.5"
        transform="rotate(-24 44 48)"
        fill="#FFFFFF"
        fillOpacity="0.65"
      />

      {/* Rosy Peach Cheeks */}
      <ellipse cx="38" cy="70" rx="6.2" ry="3.8" fill="#FFB8A9" fillOpacity="0.88" />
      <ellipse cx="82" cy="70" rx="6.2" ry="3.8" fill="#FFB8A9" fillOpacity="0.88" />

      {/* Eyes per Expression */}
      {expression === 'sleeping' ? (
        <g stroke="#263B30" strokeWidth="2.8" strokeLinecap="round">
          <path d="M41 62C43.5 65.5 48.5 65.5 51 62" />
          <path d="M69 62C71.5 65.5 76.5 65.5 79 62" />
        </g>
      ) : expression === 'celebrating' || expression === 'encouraging' ? (
        <g stroke="#263B30" strokeWidth="3" strokeLinecap="round">
          <path d="M41 64C43.5 59.5 48.5 59.5 51 64" />
          <path d="M69 64C71.5 59.5 76.5 59.5 79 64" />
        </g>
      ) : (
        <g className={shouldBlink ? 'pip-eye-blink' : undefined}>
          {/* Left Eye */}
          <circle
            cx={expression === 'thinking' ? 47 : 46}
            cy={expression === 'thinking' ? 60 : 62}
            r={expression === 'listening' ? 5.2 : 4.7}
            fill="#263B30"
          />
          <circle
            cx={expression === 'thinking' ? 48.5 : 47.6}
            cy={expression === 'thinking' ? 58.3 : 60.2}
            r="1.7"
            fill="#FFFFFF"
          />

          {/* Right Eye */}
          <circle
            cx={expression === 'thinking' ? 75 : 74}
            cy={expression === 'thinking' ? 60 : 62}
            r={expression === 'curious' ? 5.5 : expression === 'listening' ? 5.2 : 4.7}
            fill="#263B30"
          />
          <circle
            cx={expression === 'thinking' ? 76.5 : 75.6}
            cy={expression === 'thinking' ? 58.3 : 60.2}
            r="1.7"
            fill="#FFFFFF"
          />

          {/* Subtle eyebrow for curious / thinking */}
          {expression === 'curious' && (
            <path
              d="M69 52.5C72 50 76 50 79 52"
              stroke="#263B30"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
          {expression === 'thinking' && (
            <path
              d="M42 52.5C45 51 48 51.5 51 53"
              stroke="#263B30"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </g>
      )}

      {/* Mouth per Expression */}
      {expression === 'celebrating' ? (
        <path
          d="M52 70C54 78 66 78 68 70Z"
          fill="#263B30"
          stroke="#263B30"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      ) : expression === 'thinking' ? (
        <path
          d="M55 73C58 71.5 62 71.5 65 73"
          stroke="#263B30"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ) : expression === 'curious' ? (
        <circle cx="60" cy="73" r="3" fill="#263B30" />
      ) : expression === 'sleeping' ? (
        <ellipse cx="60" cy="73" rx="3.2" ry="2.2" fill="#263B30" />
      ) : expression === 'listening' ? (
        <path
          d="M55 71.5C57.5 74.5 62.5 74.5 65 71.5"
          stroke="#263B30"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ) : expression === 'explaining' ? (
        <path
          d="M54 71C56.5 76 63.5 76 66 71"
          fill="#FF9E8A"
          stroke="#263B30"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M52.5 70.5C55.5 76 64.5 76 67.5 70.5"
          stroke="#263B30"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  )

  if (interactive) {
    return (
      <button
        type="button"
        onClick={handleTap}
        aria-label={label}
        className={`inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#367E50] ${className}`}
      >
        {svgContent}
      </button>
    )
  }

  return (
    <div className={`inline-flex items-center justify-center ${className}`}>
      {svgContent}
    </div>
  )
})
