import * as React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { StatGroup, UtilizationBar, type StatItem } from '@/components/common/page'
import { getUtilizationLevel, UTILIZATION_EXPLAINER } from '@/utils/utilization'
import { cn } from '@/lib/utils'
import InfoTooltip from '../Common/InfoTooltip'
import { UtilizationBadge } from '@/components/common/data'

// Tooltip for a "fund utilization" number. Fund utilization = amount recommended ÷
// allocated (MoSPI); old snapshots only have spent ÷ allocated ("expenditure rate").
export const UtilizationInfo = ({ isLegacy, label }: { isLegacy: boolean; label: string }) => (
  <InfoTooltip
    label={`What is ${label.toLowerCase()}?`}
    content={
      isLegacy
        ? 'Legacy snapshot: recorded vendor expenditure divided by allocation. Recommendation-based utilization is being refreshed.'
        : UTILIZATION_EXPLAINER
    }
  />
)

// "Back to …" link for pages without an EntityHeader (not found, multiple matches).
export const BackLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <Link
    to={to}
    className="-ml-1 mb-2 inline-flex min-h-8 items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    {children}
  </Link>
)

// Key numbers (StatGroup) with the fund-utilization gauge beside them on wide
// screens and below them on phones.
export const KeyFigures = ({
  stats,
  utilization,
  gaugeLabel,
  gaugeInfo,
  statsClassName,
  children,
}: {
  stats: StatItem[]
  utilization: number
  gaugeLabel: string
  gaugeInfo: React.ReactNode
  statsClassName?: string
  /** Shown under the numbers. */
  children?: React.ReactNode
}) => {
  const known =
    utilization !== null && utilization !== undefined && Number.isFinite(Number(utilization))
  // Fund utilization is the headline figure: one more cell in the same row of
  // numbers, with its level badge. The bar lives in "Progress at a glance".
  const items: StatItem[] = [
    ...stats,
    {
      label: gaugeLabel,
      labelAddon: gaugeInfo,
      value: known ? `${Number(utilization).toFixed(1)}%` : '—',
      hint: known ? <UtilizationBadge value={Number(utilization)} /> : 'Not reported',
      tone: known ? getUtilizationLevel(Number(utilization)) : undefined,
    },
  ]
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <StatGroup items={items} className={statsClassName} />
      {children}
    </div>
  )
}

// Label / value rows inside a card.
export const DetailRows = ({
  rows,
}: {
  rows: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }[]
}) => (
  <dl className="divide-y text-sm">
    {rows.map((row, i) => (
      <div key={i} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
        <dt className="flex min-w-0 items-center gap-0.5 text-muted-foreground">{row.label}</dt>
        <dd
          className={cn(
            'num text-right text-foreground',
            row.strong ? 'font-semibold' : 'font-medium'
          )}
        >
          {row.value}
        </dd>
      </div>
    ))}
  </dl>
)

export const toneText = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
} as const

// Label, percentage and a thin bar coloured by the shared utilization levels.
export const ProgressRow = ({
  label,
  value,
  addon,
}: {
  label: string
  value: number
  addon?: React.ReactNode
}) => (
  <div>
    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-0.5 text-muted-foreground">
        {label}
        {addon}
      </span>
      <span className={cn('num font-semibold', toneText[getUtilizationLevel(value)])}>
        {value.toFixed(1)}%
      </span>
    </div>
    <UtilizationBar value={value} label={label} className="h-2" />
  </div>
)

// Tabs: read ?tab= (with old aliases) and write it back so links can be shared.
export const useTabParam = (
  tabs: readonly string[],
  aliases: Record<string, string> = {}
): [string, (tab: string) => void] => {
  const [params, setParams] = useSearchParams()
  const raw = (params.get('tab') || '').toLowerCase()
  const mapped = aliases[raw] || raw
  const active = tabs.includes(mapped) ? mapped : tabs[0]
  const setActive = React.useCallback(
    (tab: string) => {
      setParams(
        prev => {
          const next = new URLSearchParams(prev)
          if (tab === tabs[0]) next.delete('tab')
          else next.set('tab', tab)
          return next
        },
        { replace: true, preventScrollReset: true }
      )
    },
    [setParams, tabs]
  )
  return [active, setActive]
}
