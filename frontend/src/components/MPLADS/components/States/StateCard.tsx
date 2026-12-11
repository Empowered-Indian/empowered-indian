import { Link } from 'react-router-dom'
import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatAmount, formatCount as formatCountShared } from '@/components/common/data'
import { getUtilizationLevel } from '../../../../utils/utilization'

const formatCount = (num: number) => formatCountShared(num || 0)
const formatINRCompact = (value: number) => formatAmount(value)

const levelText = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
}
const levelFill = { high: 'bg-level-high', medium: 'bg-level-medium', low: 'bg-level-low' }

const UtilizationIcon = ({ level }: { level: string }) => {
  const cls = 'h-3.5 w-3.5'
  if (level === 'high') return <TrendingUp aria-hidden="true" className={cls} />
  if (level === 'medium') return <Minus aria-hidden="true" className={cls} />
  return <TrendingDown aria-hidden="true" className={cls} />
}

// Compact state card: one bordered surface, same layout as MPCard.
// The whole card is a link to the state page.
const StateCard = ({ state }) => {
  const name = state.name || state.state || 'Unknown State'
  const totalMPs = state.totalMPs || state.mpCount || 0
  const totalAllocated = state.totalAllocated || 0
  const totalExpenditure = state.totalExpenditure || 0
  const totalRecommendedAmount = state.totalRecommendedAmount
  const utilizationPercentage = Number(state.utilizationPercentage) || 0
  const totalWorksCompleted = state.totalWorksCompleted || state.completedWorksCount || 0
  const totalWorksRecommended = state.totalWorksRecommended || state.recommendedWorksCount || 0
  const rank = state.rank || 0
  const totalStates = state.totalStates || 0

  const completionRate =
    totalWorksRecommended > 0
      ? `${Math.min((totalWorksCompleted / totalWorksRecommended) * 100, 100).toFixed(0)}%`
      : '—'

  const isLegacy = state.utilizationDefinition === 'vendor_expenditure_legacy'
  const level = getUtilizationLevel(utilizationPercentage)
  const stateSlug = name.toLowerCase().replace(/\s+/g, '-')

  const caption = isLegacy
    ? `${formatINRCompact(totalExpenditure)} of ${formatINRCompact(totalAllocated)} paid to vendors`
    : totalRecommendedAmount != null
      ? `${formatINRCompact(totalRecommendedAmount)} of ${formatINRCompact(totalAllocated)} recommended`
      : null

  return (
    <Link
      to={`/mplads/states/${stateSlug}`}
      className="flex min-w-0 flex-col gap-3.5 rounded-xl border bg-card p-4 font-normal text-inherit no-underline transition-colors hover:border-primary/50 hover:text-inherit"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            className="font-sans truncate text-base font-semibold leading-snug text-foreground"
            title={name}
          >
            {name}
          </h3>
          <p
            className="num mt-0.5 text-[0.8125rem] text-muted-foreground"
            title="Includes current and recent MPs with active MPLADS projects, so it can exceed the number of seats."
          >
            {formatCount(totalMPs)} {totalMPs === 1 ? 'MP' : 'MPs'}
          </p>
        </div>
        {rank > 0 && (
          <span
            className="num shrink-0 whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-semibold text-foreground"
            title={totalStates ? `Rank ${rank} of ${totalStates} by utilization` : undefined}
          >
            #{rank}
            {totalStates ? (
              <span className="font-normal text-muted-foreground"> of {totalStates}</span>
            ) : null}
          </span>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[0.8125rem] font-medium text-foreground">
            {isLegacy ? 'Expenditure rate' : 'Fund utilization'}
          </span>
          <span
            className={cn(
              'num inline-flex items-center gap-1 text-sm font-semibold',
              levelText[level]
            )}
          >
            <UtilizationIcon level={level} />
            {utilizationPercentage.toFixed(1)}%
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className={cn('h-full rounded-full', levelFill[level])}
            style={{ width: `${Math.min(Math.max(utilizationPercentage, 0), 100)}%` }}
          />
        </div>
        {caption && <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{caption}</p>}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t pt-3">
        {[
          ['Allocated', formatINRCompact(totalAllocated)],
          ['Spent', formatINRCompact(totalExpenditure)],
          ['Works done', formatCount(totalWorksCompleted)],
          ['Completion', completionRate],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="whitespace-nowrap text-[0.6875rem] text-muted-foreground">{label}</dt>
            <dd className="num mt-0.5 whitespace-nowrap text-sm font-semibold text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Link>
  )
}

export default StateCard
