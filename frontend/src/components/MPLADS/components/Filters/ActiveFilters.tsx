import { X } from 'lucide-react'
import { ACTIVE_FILTER_KEYS, isFilterActive, useFilters } from '../../../../contexts/FilterContext'
import { formatTermOrdinal } from '../../../../utils/lsTerm'
import { cn } from '@/lib/utils'

const LABELS: Record<string, string> = {
  state: 'State',
  house: 'House',
  lsTerm: 'Term',
}

const formatValue = (key: string, value: any) =>
  key === 'lsTerm' ? `${formatTermOrdinal(value)} Lok Sabha` : String(value)

// Removable chips for the non-default filters. Renders nothing when only
// defaults are set, so "Both houses" is never shown as a filter.
const ActiveFilters = ({ className = '' }: { className?: string }) => {
  const { filters, updateFilter, updateMultipleFilters } = useFilters()

  const active = ACTIVE_FILTER_KEYS.filter(key => isFilterActive(key, filters[key], filters))
  if (active.length === 0) return null

  const remove = (key: string) => {
    if (key === 'house') updateMultipleFilters({ house: 'Both Houses', lsTerm: 18 })
    else if (key === 'lsTerm') updateFilter('lsTerm', 18)
    else updateFilter(key, '')
  }

  return (
    <ul className={cn('flex list-none flex-wrap gap-2', className)} aria-label="Active filters">
      {active.map(key => (
        <li
          key={key}
          className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted pl-2.5 pr-1 text-[0.8125rem] text-foreground"
        >
          <span className="text-muted-foreground">{LABELS[key]}:</span>
          <span>{formatValue(key, filters[key])}</span>
          <button
            type="button"
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => remove(key)}
            aria-label={`Remove ${LABELS[key]} filter`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

export default ActiveFilters
