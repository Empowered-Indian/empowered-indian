import { useEffect, useState } from 'react'
import { useFilters } from '../../../../contexts/FilterContext'
import { useFilterData } from '../../../../hooks/useFilterData'
import { mpladsAPI } from '../../../../services/api/mplads'
import { formatTermOrdinal, getKnownTerms, normalizeTerms } from '../../../../utils/lsTerm'
import { FilterField } from '@/components/common/FilterBar'
import { NativeSelect } from '@/components/ui/native-select'

// Sort options for GET /summary/mps (sortBy + order). Keep in sync with the
// backend's MP_SUMMARY_SORT_FIELDS.
// eslint-disable-next-line react-refresh/only-export-components
export const SORT_OPTIONS = [
  { value: 'utilizationPercentage:desc', label: 'Highest fund utilization' },
  { value: 'utilizationPercentage:asc', label: 'Lowest fund utilization' },
  { value: 'allocatedAmount:desc', label: 'Biggest MP fund' },
  { value: 'totalExpenditure:desc', label: 'Most money spent' },
  { value: 'completedWorksCount:desc', label: 'Most projects completed' },
  { value: 'mpName:asc', label: 'Name (A–Z)' },
]

type FilterPanelProps = {
  /** Prefix for control ids, so the panel can appear more than once per page. */
  idPrefix?: string
}

// The filters the MP search endpoint actually honours: state, house, Lok Sabha
// term and sort. (Utilization/amount ranges, constituency, work status, sector
// and year were removed: /summary/mps ignores them, so they changed nothing.)
// Renders <FilterField>s meant to sit inside a <FilterBar>.
const FilterPanel = ({ idPrefix = 'search' }: FilterPanelProps) => {
  const { filters, updateFilter, updateMultipleFilters } = useFilters()
  const { filterData, loading } = useFilterData()
  const [terms, setTerms] = useState<number[]>(getKnownTerms())

  useEffect(() => {
    let mounted = true
    mpladsAPI
      .getTerms()
      .then(resp => {
        const normalized = normalizeTerms(resp?.data)
        if (mounted && normalized.length) setTerms(normalized)
      })
      .catch(() => {
        /* keep the known terms */
      })
    return () => {
      mounted = false
    }
  }, [])

  const states: string[] = filterData.states || []
  const houses: string[] = filterData.houses?.length
    ? filterData.houses
    : ['Lok Sabha', 'Rajya Sabha']
  const sortValue = `${filters.sortBy}:${filters.sortOrder}`
  const sortKnown = SORT_OPTIONS.some(o => o.value === sortValue)
  const id = (name: string) => `${idPrefix}-${name}`

  return (
    <>
      <FilterField label="State" htmlFor={id('state')} className="sm:w-48">
        <NativeSelect
          id={id('state')}
          value={filters.state || ''}
          onChange={e => updateFilter('state', e.target.value)}
          disabled={loading.states && states.length === 0}
        >
          <option value="">All states</option>
          {filters.state && !states.includes(filters.state) && (
            <option value={filters.state}>{filters.state}</option>
          )}
          {states.map(state => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </NativeSelect>
      </FilterField>

      <FilterField label="House" htmlFor={id('house')} className="sm:w-52">
        <NativeSelect
          id={id('house')}
          value={filters.house || 'Both Houses'}
          onChange={e => {
            const house = e.target.value
            updateMultipleFilters(house === 'Lok Sabha' ? { house } : { house, lsTerm: 18 })
          }}
        >
          <option value="Both Houses">Lok Sabha + Rajya Sabha</option>
          {houses.map(house => (
            <option key={house} value={house}>
              {house}
            </option>
          ))}
        </NativeSelect>
      </FilterField>

      {filters.house === 'Lok Sabha' && (
        <FilterField label="Lok Sabha" htmlFor={id('term')} className="sm:w-36">
          <NativeSelect
            id={id('term')}
            value={String(filters.lsTerm || 18)}
            onChange={e => updateFilter('lsTerm', Number(e.target.value))}
          >
            {terms.map(t => (
              <option key={t} value={String(t)}>
                {formatTermOrdinal(t)}
                {t === Math.max(...terms) ? ' (current)' : ''}
              </option>
            ))}
          </NativeSelect>
        </FilterField>
      )}

      <FilterField label="Sort by" htmlFor={id('sort')} className="sm:w-52">
        <NativeSelect
          id={id('sort')}
          value={sortKnown ? sortValue : SORT_OPTIONS[0].value}
          onChange={e => {
            const [sortBy, sortOrder] = e.target.value.split(':')
            updateMultipleFilters({ sortBy, sortOrder })
          }}
        >
          {SORT_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      </FilterField>
    </>
  )
}

export default FilterPanel
