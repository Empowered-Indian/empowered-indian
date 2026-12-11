import * as React from 'react'

import { cn } from '@/lib/utils'

export type StatItem = {
  label: React.ReactNode
  value: React.ReactNode
  /** Secondary line under the value, e.g. "of ₹17 Cr" or the period. */
  hint?: React.ReactNode
  /** Optional tooltip/icon after the label. */
  labelAddon?: React.ReactNode
  /** Colour the value by utilization level. */
  tone?: 'high' | 'medium' | 'low'
}

// Column layout by item count: 2 columns on small screens, all in one row once
// there is room. An odd last item spans the full row while in 2 columns.
const layout: Record<number, { grid: string; lastOdd: string }> = {
  1: { grid: 'grid-cols-1', lastOdd: '' },
  2: { grid: 'grid-cols-2', lastOdd: '' },
  3: { grid: 'grid-cols-2 sm:grid-cols-3', lastOdd: 'col-span-2 sm:col-span-1' },
  4: { grid: 'grid-cols-2 lg:grid-cols-4', lastOdd: '' },
  5: { grid: 'grid-cols-2 lg:grid-cols-5', lastOdd: 'col-span-2 lg:col-span-1' },
  6: { grid: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6', lastOdd: '' },
}

const toneClass = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
}

// A row of key numbers inside ONE bordered card, separated by dividers —
// instead of a separate oversized box per number. Wraps to 2 columns on phones.
export const StatGroup = ({ items, className }: { items: StatItem[]; className?: string }) => (
  <dl
    className={cn(
      'grid overflow-hidden rounded-xl border bg-card',
      (layout[items.length] ?? layout[6]).grid,
      className
    )}
  >
    {items.map((item, i) => (
      <div
        key={i}
        className={cn(
          // Hairline dividers between cells that work at any column count.
          'min-w-0 px-4 py-3 shadow-[-1px_-1px_0_0_hsl(var(--border))]',
          i === items.length - 1 && layout[items.length]?.lastOdd
        )}
      >
        <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {item.label}
          {item.labelAddon}
        </dt>
        <dd
          className={cn(
            'num mt-0.5 truncate text-xl font-semibold text-foreground',
            item.tone && toneClass[item.tone]
          )}
        >
          {item.value}
        </dd>
        {item.hint && <dd className="mt-0.5 text-xs text-muted-foreground">{item.hint}</dd>}
      </div>
    ))}
  </dl>
)

export default StatGroup
