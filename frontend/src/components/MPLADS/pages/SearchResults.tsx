import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Filter, RotateCcw } from 'lucide-react'
import { useMPSummary } from '../../../hooks/useApi'
import { buildMPSlugHuman, normalizeMPSlug } from '../../../utils/slug'
import { useFilters } from '../../../contexts/FilterContext'
import SearchBar from '../components/Search/SearchBar'
import FilterPanel from '../components/Filters/FilterPanel'
import ActiveFilters from '../components/Filters/ActiveFilters'
import Seo from '../../common/Seo'
import { FilterBar, FilterBarActions, FilterField } from '@/components/common/FilterBar'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/common/data'
import { formatINRCompact } from '../../../utils/formatters'
import { getUtilizationLevel } from '../../../utils/utilization'
import { PageHeader } from '@/components/common/page'
import { cn } from '@/lib/utils'

const LEVEL_TEXT = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
}

const statLabel = 'text-xs font-medium text-muted-foreground'
const statValue = 'num whitespace-nowrap text-sm font-semibold'

const cardClass =
  'flex h-full min-w-0 flex-col gap-1 rounded-xl border bg-card px-4 py-3.5 text-card-foreground no-underline transition-[border-color,box-shadow]'

const PAGE_SIZE = 20

const formatConstituencyName = (constituency: string, house: string, state: string) => {
  // Rajya Sabha members have no constituency; the data uses placeholder names
  if (constituency === 'Sitting Rajya Sabha') return state || house
  if (constituency === 'Nominated Rajya Sabha') return 'Nominated'
  return [constituency, state].filter(Boolean).join(', ') || house
}

const SearchResults = () => {
  const [searchParams] = useSearchParams()
  const { filters, getApiParams, getActiveFilterCount, resetFilters } = useFilters()
  const [pageNo, setPageNo] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const resultsRef = useRef<HTMLDivElement>(null)

  const urlQuery = (searchParams.get('q') || '').trim()

  // The URL is the source of truth for the query; the context supplies
  // state / house / term / sort.
  const apiParams = useMemo(() => {
    const params = { ...getApiParams() }
    delete params.search
    if (urlQuery) params.search = urlQuery
    return params
  }, [getApiParams, urlQuery])
  const filterKey = JSON.stringify(apiParams)

  useEffect(() => {
    setPageNo(1)
  }, [filterKey])

  const { data, isLoading, isFetching, error, refetch } = useMPSummary({
    ...apiParams,
    page: pageNo,
    limit: PAGE_SIZE,
  })

  const results: any[] = Array.isArray(data?.data?.mps)
    ? data.data.mps
    : Array.isArray(data?.data)
      ? data.data
      : []
  const pagination = data?.pagination || data?.data?.pagination || {}
  const totalCount: number = pagination.totalCount ?? pagination.total ?? results.length
  const totalPages: number = pagination.totalPages || pagination.pages || 1
  const currentPage: number = pagination.currentPage || pagination.page || pageNo
  const activeFilterCount = getActiveFilterCount()

  const changePage = (delta: number) => {
    setPageNo(prev => Math.min(totalPages, Math.max(1, prev + delta)))
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const title = urlQuery ? `Search results for “${urlQuery}”` : 'Search MPs'
  const summary = isLoading
    ? 'Searching…'
    : error
      ? ''
      : `${totalCount.toLocaleString('en-IN')} ${totalCount === 1 ? 'MP' : 'MPs'}${
          urlQuery ? ` match “${urlQuery}”` : ''
        }`

  return (
    <div className="w-full min-w-0">
      <Seo
        title={urlQuery ? `Search: ${urlQuery}` : 'Search MPs'}
        description="Search MPs by name, constituency or state and see how much of their MP fund was spent."
        path="/mplads/search"
        noindex
      />

      <PageHeader
        title={<span className="[overflow-wrap:anywhere]">{title}</span>}
        description="Find your MP by name, constituency or state, and see how much of their MP fund was spent."
      />

      <FilterBar aria-label="Search and filter MPs">
        <FilterField label="Search" htmlFor="search-results-query" hideLabel grow>
          <SearchBar
            id="search-results-query"
            initialQuery={urlQuery}
            label="Search MPs, constituencies or states"
            placeholder="Search MPs, constituencies or states…"
          />
        </FilterField>

        <div
          className={cn('w-full flex-col gap-3 sm:contents', showFilters ? 'flex' : 'hidden')}
          id="search-results-filters"
        >
          <FilterPanel idPrefix="search-results" />
        </div>

        <FilterBarActions>
          <Button
            type="button"
            variant="outline"
            className="h-10 flex-1 gap-2 sm:hidden"
            aria-expanded={showFilters}
            aria-controls="search-results-filters"
            onClick={() => setShowFilters(v => !v)}
          >
            <Filter aria-hidden="true" />
            Filters
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-10 flex-1 gap-2 sm:flex-none"
            onClick={resetFilters}
            disabled={activeFilterCount === 0}
          >
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        </FilterBarActions>
      </FilterBar>

      <div
        className="mb-3 mt-5 flex scroll-mt-20 flex-wrap items-center gap-x-4 gap-y-2"
        ref={resultsRef}
      >
        <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
          {summary}
        </p>
        <ActiveFilters />
      </div>

      {isLoading ? (
        <ul
          className="grid list-none grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
          aria-busy="true"
          aria-label="Loading results"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className={cn(cardClass, 'gap-2')}>
              <span className="block h-4 w-3/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <span className="block h-3 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <span className="mt-1 block h-8 w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <div
          className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground"
          role="alert"
        >
          <p className="text-base font-semibold text-foreground">Couldn’t load results</p>
          <p>Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-2" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : results.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          <p className="text-base font-semibold text-foreground">No MPs found</p>
          <p>
            {activeFilterCount > 0
              ? 'Nothing matches this search with the current filters.'
              : 'Check the spelling, or search by constituency or state instead.'}
          </p>
          {activeFilterCount > 0 && (
            <Button type="button" variant="outline" className="mt-2" onClick={resetFilters}>
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <ul
          className={cn(
            'grid list-none grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3',
            isFetching && 'opacity-60'
          )}
          aria-busy={isFetching}
        >
          {results.map(mp => {
            const id = mp._id || mp.id
            const slug = normalizeMPSlug(
              buildMPSlugHuman(mp, { lsTerm: filters?.lsTerm }) || String(id)
            )
            const utilization = Number(mp.utilizationPercentage) || 0
            return (
              <li key={id}>
                <Link
                  to={`/mplads/mps/${encodeURIComponent(slug)}`}
                  className={cn(
                    cardClass,
                    'hover:border-ring/50 hover:shadow-[0_1px_3px_rgb(15_23_42/0.08)]'
                  )}
                >
                  <span className="truncate text-[0.9375rem] font-semibold leading-snug">
                    {mp.mpName || mp.name}
                  </span>
                  <span className="truncate text-[0.8125rem] text-muted-foreground">
                    {formatConstituencyName(mp.constituency, mp.house, mp.state)} · {mp.house}
                  </span>
                  <dl className="mt-2 grid grid-cols-3 gap-2 border-t pt-2">
                    <div>
                      <dt className={statLabel}>MP fund</dt>
                      <dd className={statValue}>
                        {formatINRCompact(mp.allocatedAmount || mp.totalAllocated)}
                      </dd>
                    </div>
                    <div>
                      <dt className={statLabel}>Spent</dt>
                      <dd className={statValue}>{formatINRCompact(mp.totalExpenditure)}</dd>
                    </div>
                    <div>
                      <dt className={statLabel}>Fund utilization</dt>
                      <dd className={cn(statValue, LEVEL_TEXT[getUtilizationLevel(utilization)])}>
                        {utilization.toFixed(1)}%
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {!isLoading && !error && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPageChange={p => changePage(p - currentPage)}
          className="mt-6"
        />
      )}
    </div>
  )
}

export default SearchResults
