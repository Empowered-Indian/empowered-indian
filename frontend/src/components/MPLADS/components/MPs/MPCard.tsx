import { Link } from 'react-router-dom'
import { MapPin, TrendingUp, TrendingDown, Minus, TriangleAlert } from 'lucide-react'
import InfoTooltip from '../Common/InfoTooltip'
import { formatINRCompact } from '../../../../utils/formatters'
import { buildMPSlugHuman, normalizeMPSlug } from '../../../../utils/slug'
import { useFilters } from '../../../../contexts/FilterContext'
import { getUtilizationLevel } from '../../../../utils/utilization'
import { UtilizationBar } from '@/components/common/page'
import { cn } from '@/lib/utils'

const LEVEL_TEXT = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
}

type MPCardProps = {
  mp: any
  rank?: number | null
  /** 'list' lays the card out as one row on wide screens. */
  variant?: 'grid' | 'list'
}

const MPCard = ({ mp, rank = null, variant = 'grid' }: MPCardProps) => {
  const formatCurrency = amount => formatINRCompact(amount)

  const formatNumber = num => {
    return new Intl.NumberFormat('en-IN').format(num || 0)
  }

  const getUtilizationClass = getUtilizationLevel

  const getUtilizationIcon = percentage => {
    const level = getUtilizationLevel(percentage)
    const cls = 'h-3.5 w-3.5'
    if (level === 'high') return <TrendingUp className={cls} aria-hidden="true" />
    if (level === 'medium') return <Minus className={cls} aria-hidden="true" />
    return <TrendingDown className={cls} aria-hidden="true" />
  }

  const { filters } = useFilters()
  const mpId = mp.id || mp._id
  const slug = normalizeMPSlug(buildMPSlugHuman(mp, { lsTerm: filters?.lsTerm }))
  // Use utilization percentage as primary metric
  const utilizationPercentage = mp.utilizationPercentage || 0
  const completionRate =
    mp.completionRate ||
    ((mp.recommendedWorksCount || 0) > 0
      ? Math.min(((mp.completedWorksCount || 0) / (mp.recommendedWorksCount || 0)) * 100, 100)
      : 0)
  const inProgressPayments =
    mp.inProgressPayments !== undefined
      ? mp.inProgressPayments
      : (mp.totalExpenditure || 0) - (mp.completedWorksValue || mp.totalCompletedAmount || 0)
  const showWarning =
    (mp.totalExpenditure || 0) > 0 &&
    Math.max(inProgressPayments, 0) / (mp.totalExpenditure || 0) > 0.5

  const isLegacy = mp.utilizationDefinition === 'vendor_expenditure_legacy'
  const level = getUtilizationClass(utilizationPercentage)
  const list = variant === 'list'

  return (
    <Link
      to={`/mplads/mps/${encodeURIComponent(slug || String(mpId))}`}
      className={cn(
        'flex min-w-0 flex-col gap-3.5 rounded-xl border bg-card p-4 font-normal text-inherit no-underline transition-colors hover:border-primary/50 hover:text-inherit',
        list &&
          'min-[900px]:grid min-[900px]:grid-cols-[minmax(220px,1.2fr)_minmax(200px,1fr)_minmax(320px,1.4fr)] min-[900px]:items-center min-[900px]:gap-6 min-[900px]:px-4 min-[900px]:py-3'
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            className="truncate font-sans text-base font-semibold leading-snug text-foreground"
            title={mp.mpName || mp.name}
          >
            {mp.mpName || mp.name}
          </h3>
          <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[0.8125rem] text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate" title={`${mp.constituency}, ${mp.state}`}>
              {mp.constituency}, {mp.state}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          {rank && (
            <span className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
              #{rank}
            </span>
          )}
          {mp.house && (
            <span className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
              {mp.house}
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-foreground">
            {isLegacy ? 'Expenditure rate' : 'Fund utilization'}
            <InfoTooltip
              content={
                isLegacy
                  ? 'Legacy snapshot: recorded vendor expenditure divided by allocation. Recommendation-based utilization is being refreshed.'
                  : 'MoSPI MP fund utilization: recommended amount divided by allocated amount. Vendor-payment expenditure is shown separately.'
              }
              position="top"
              size="small"
            />
          </span>
          <span
            className={cn(
              'num inline-flex items-center gap-1 text-sm font-semibold',
              LEVEL_TEXT[level]
            )}
          >
            {getUtilizationIcon(utilizationPercentage)}
            {utilizationPercentage.toFixed(1)}%
          </span>
        </div>
        <UtilizationBar value={utilizationPercentage} />
        <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
          {isLegacy
            ? `${formatCurrency(mp.totalExpenditure)} of ${formatCurrency(mp.allocatedAmount || mp.totalAllocated)} paid to vendors`
            : `${formatCurrency(mp.totalRecommendedAmount)} of ${formatCurrency(mp.allocatedAmount || mp.totalAllocated)} recommended`}
        </p>
      </div>

      <dl
        className={cn(
          'grid grid-cols-4 gap-2 border-t pt-3 max-[380px]:grid-cols-2 max-[380px]:gap-y-3',
          list && 'min-[900px]:border-t-0 min-[900px]:pt-0'
        )}
      >
        {[
          ['Allocated', formatCurrency(mp.allocatedAmount || mp.totalAllocated)],
          ['Spent', formatCurrency(mp.totalExpenditure)],
          [
            'Works done',
            <>
              {formatNumber(mp.completedWorksCount || 0)}
              <span className="font-normal text-muted-foreground">
                {' '}
                / {formatNumber(mp.recommendedWorksCount || 0)}
              </span>
            </>,
          ],
          ['Completion', `${completionRate.toFixed(0)}%`],
        ].map(([label, value]) => (
          <div key={label as string} className="min-w-0">
            <dt className="whitespace-nowrap text-[0.6875rem] text-muted-foreground">{label}</dt>
            <dd className="num mt-0.5 whitespace-nowrap text-sm font-semibold text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {showWarning && (
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-md bg-level-medium-bg px-2 py-1.5 text-xs text-amber-800',
            list && 'min-[900px]:col-span-full'
          )}
        >
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatCurrency(inProgressPayments)} recorded on ongoing works</span>
        </div>
      )}
    </Link>
  )
}

export default MPCard
