import { memo } from 'react'
import { CATEGORY_META } from '../data/demoData'
import { CategoryBreakdownItem } from '../types'
import { formatINR } from '../utils/format'

interface SpendingDonutChartProps {
  breakdown: CategoryBreakdownItem[]
  totalSpent: number
}

export const SpendingDonutChart = memo(function SpendingDonutChart({
  breakdown,
  totalSpent,
}: SpendingDonutChartProps) {
  const radius = 64
  const circumference = 2 * Math.PI * radius
  const activeSlices = breakdown.filter((item) => item.amount > 0)

  let cumulativeOffset = 0

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-48 w-48">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={
            totalSpent > 0
              ? `Category spending breakdown donut chart totaling ${formatINR(totalSpent)}`
              : 'No expenses recorded yet'
          }
        >
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="transparent"
            stroke="#E7E2D9"
            strokeWidth="22"
          />

          {totalSpent > 0 &&
            activeSlices.map((slice) => {
              const fraction = slice.amount / totalSpent
              const strokeLength = fraction * circumference
              const gap = activeSlices.length > 1 ? 3 : 0
              const dashArray = `${Math.max(0, strokeLength - gap)} ${circumference}`
              const dashOffset = -cumulativeOffset
              cumulativeOffset += strokeLength

              return (
                <circle
                  key={slice.category}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="transparent"
                  stroke={CATEGORY_META[slice.category].color}
                  strokeWidth="22"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                />
              )
            })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] uppercase tracking-wider text-[#4D6357]">
            Total Spent
          </span>
          <span className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#263B30]">
            {formatINR(totalSpent)}
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {breakdown.map((item) => (
          <div
            key={item.category}
            className="flex items-center gap-1.5 rounded-full border border-[#E3EBDF] bg-[#FFF9F0] px-2.5 py-1 text-xs"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: CATEGORY_META[item.category].color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#263B30]">{item.category}</span>
            <span className="tabular-nums text-[#4D6357]">
              {item.percentOfSpent.toFixed(0)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
})
