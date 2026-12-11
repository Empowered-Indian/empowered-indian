import * as React from 'react'
import { Minus, TrendingDown, TrendingUp, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  UTILIZATION_LEVEL_LABELS,
  UTILIZATION_LEVEL_RANGES,
  type UtilizationLevel,
} from '@/utils/utilization'

// Shared pieces of the Browse States and Browse MPs pages.

const LEVEL_ICONS = { high: TrendingUp, medium: Minus, low: TrendingDown }

/** Three compact cards (high / average / needs improvement) that double as filters. */
export const PerformanceGroups = ({
  counts,
  active,
  onSelect,
}: {
  counts: Record<UtilizationLevel, number>
  active: string
  onSelect: (value: string) => void
}) => (
  <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
    {(['high', 'medium', 'low'] as const).map(level => {
      const Icon = LEVEL_ICONS[level]
      return (
        <button
          key={level}
          type="button"
          aria-pressed={active === level}
          onClick={() => onSelect(active === level ? 'all' : level)}
          className="flex min-w-0 flex-col rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/40 aria-pressed:border-primary aria-pressed:bg-primary/[0.04] sm:px-4 sm:py-3.5"
        >
          <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-foreground sm:text-[0.8125rem]">
            <Icon
              className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block"
              aria-hidden="true"
            />
            {UTILIZATION_LEVEL_LABELS[level]}
          </span>
          <span className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
            <span className="num text-[1.375rem] font-semibold leading-tight text-foreground">
              {counts[level]}
            </span>
            <span className="text-xs text-muted-foreground">
              {UTILIZATION_LEVEL_RANGES[level]} utilization
            </span>
          </span>
        </button>
      )
    })}
  </div>
)

/** Removable pill for an active filter under the list heading. */
export const FilterChip = ({
  children,
  onRemove,
  removeLabel,
}: {
  children: React.ReactNode
  onRemove: () => void
  removeLabel: string
}) => (
  <span className="inline-flex h-7 items-center gap-1 rounded-full bg-primary/[0.08] pl-2.5 pr-1 text-[0.8125rem] font-medium text-primary">
    {children}
    <button
      type="button"
      onClick={onRemove}
      aria-label={removeLabel}
      className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <X className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  </span>
)

/** "All States & UTs (36)" heading row with optional filter chips. */
export const ListHeading = ({
  title,
  children,
  className,
}: {
  title: React.ReactNode
  children?: React.ReactNode
  className?: string
}) => (
  <div className={cn('mb-3 flex flex-wrap items-center gap-x-4 gap-y-2', className)}>
    <h2 className="font-sans text-base font-semibold text-foreground">{title}</h2>
    {children && <div className="flex flex-wrap gap-1.5">{children}</div>}
  </div>
)

/** The national period label is the same for every total: on phones show it once. */
export const periodHint = (label: string, index: number) => (
  <span className={index > 0 ? 'max-sm:hidden' : undefined}>{label}</span>
)
