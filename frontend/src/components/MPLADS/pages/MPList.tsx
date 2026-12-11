import { useState, useMemo, useEffect, useRef, memo } from 'react'
import { useMPSummary, useOverview } from '../../../hooks/useApi'
import MPCard from '../components/MPs/MPCard'
import InfoTooltip from '../components/Common/InfoTooltip'
import SkeletonLoader from '../components/Common/SkeletonLoader'
import ErrorDisplay from '../components/Common/ErrorDisplay'
import ResultsFeedback from '../components/Common/ResultsFeedback'
import { showInfoToast } from '../../../utils/errorHandling'
import { LoadMore } from '@/components/common/data'
import { SearchField } from '@/components/ui/search-field'
import { NativeSelect } from '@/components/ui/native-select'
import { FilterBar, FilterField, FilterBarActions } from '@/components/common/FilterBar'
import { PageHeader, StatGroup } from '@/components/common/page'
import { ViewToggle, type ViewMode } from '@/components/common/ViewToggle'
import {
  getUtilizationLevel,
  UTILIZATION_LEVEL_LABELS,
  UTILIZATION_LEVEL_RANGES,
} from '../../../utils/utilization'
import { FilterChip, ListHeading, PerformanceGroups, periodHint } from './listPageParts'
import { formatINRCompact } from '../../../utils/formatters'
import { sanitizeInput } from '../../../utils/inputSanitization'
import Seo from '../../common/Seo'
import { breadcrumbList } from '../../../utils/seoContent.js'
import { useFilters } from '../../../contexts/FilterContext'
import { getPeriodLabel } from '../../../utils/lsTerm'

const MPList = () => {
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('utilizationPercentage')
  const [sortOrder, setSortOrder] = useState('desc')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [filterRange, setFilterRange] = useState('all')
  // Use global house/lsTerm from FilterContext instead of local override
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(48) // default to a multiple of typical 4-column grid
  const [allMPs, setAllMPs] = useState<any[]>([])
  const gridRef = useRef<HTMLDivElement | null>(null)
  const [columns, setColumns] = useState(4)

  const { data: overviewData } = useOverview()
  const { filters, updateFilter } = useFilters()
  const effectiveSortBy =
    sortBy === 'expenditurePercentage' &&
    overviewData?.data?.utilizationDefinition === 'vendor_expenditure_legacy'
      ? 'utilizationPercentage'
      : sortBy

  const { data, isLoading, isFetching, error, refetch } = useMPSummary({
    search: debouncedSearchQuery,
    sortBy: effectiveSortBy,
    order: sortOrder,
    // Do not pass house/ls_term here; rely on FilterContext via useMPSummary
    page,
    limit,
  })

  // Get all MPs for statistics (no pagination)
  const { data: allMPsData } = useMPSummary({
    page: 1,
    limit: 800, // Get all MPs for statistics
  })

  const uiHouse =
    (filters?.house || 'Lok Sabha') === 'Both Houses' ? 'all' : filters?.house || 'Lok Sabha'
  const periodLabel =
    (filters?.house || 'Lok Sabha') === 'Lok Sabha'
      ? getPeriodLabel(filters?.lsTerm || 18)
      : filters?.house === 'Rajya Sabha'
        ? 'Rajya Sabha'
        : `Both Houses • ${getPeriodLabel(filters?.lsTerm || 18)}`

  const mps = useMemo<any[]>(() => {
    return Array.isArray(data?.data) ? data.data : []
  }, [data?.data])
  const totalMPs = data?.pagination?.totalCount || 0
  const totalPages = data?.pagination?.totalPages || Math.ceil(totalMPs / limit)
  const hasMore = page < totalPages

  // Detect grid column count and align page size (limit) to a multiple of columns
  useEffect(() => {
    if (!gridRef.current) return
    const MIN_CARD_WIDTH = 300 // matches the grid's minmax(300px, 1fr)
    const GRID_GAP = 12 // matches the grid's gap-3

    const computeColumns = () => {
      if (!gridRef.current) return 4 // Default fallback
      const width = gridRef.current.clientWidth || 0
      const col = Math.max(1, Math.floor((width + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP)))
      return col
    }

    const apply = () => {
      if (!gridRef.current) return // Guard clause
      const col = computeColumns()
      if (col !== columns) {
        setColumns(col)
        const newLimit = col * 12 // 12 rows per load; keeps rows full
        setLimit(newLimit)
        setPage(1)
        setAllMPs([])
      }
    }

    apply()
    const ro = new ResizeObserver(apply)
    if (gridRef.current) {
      ro.observe(gridRef.current)
    }
    window.addEventListener('resize', apply)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', apply)
    }
  }, [columns])

  // Ensure initial computation when items mount or view mode toggles
  useEffect(() => {
    if (viewMode !== 'grid') return
    if (!gridRef.current) return
    const MIN_CARD_WIDTH = 300
    const GRID_GAP = 12
    const width = gridRef.current.clientWidth || 0
    const col = Math.max(1, Math.floor((width + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP)))
    if (col !== columns) {
      setColumns(col)
      const newLimit = col * 12
      setLimit(newLimit)
      setPage(1)
      setAllMPs([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, allMPs.length])

  // Accumulate MPs across pages for infinite scrolling
  useEffect(() => {
    if (!mps) return
    if (page === 1) {
      setAllMPs(mps)
    } else if (mps.length > 0) {
      setAllMPs(prev => {
        // Avoid duplicates by id
        const existingIds = new Set(prev.map(x => x.id || x._id))
        const next = mps.filter(x => !existingIds.has(x.id || x._id))
        return [...prev, ...next]
      })
    }
  }, [mps, page])

  // Debounce search query (increase to 800ms for heavy operations)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, 800)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Reset accumulated list when core filters/sort change (but not on search)
  useEffect(() => {
    setAllMPs([])
    setPage(1)
  }, [sortBy, sortOrder, filterRange, filters.house, filters.lsTerm])

  // Show search status without clearing content during debounce
  const isSearching = searchQuery !== debouncedSearchQuery

  // Removed auto-loading via IntersectionObserver to keep the page footer reachable.

  // Calculate filtered MPs and available houses (memoized)
  const { filteredMPs, houses } = useMemo(() => {
    const pagedSource = allMPs.length > 0 ? allMPs : mps
    const fullSource: any[] = Array.isArray(allMPsData?.data) ? allMPsData.data : []
    const source = pagedSource.length > 0 ? pagedSource : fullSource
    if (source.length === 0) return { filteredMPs: [], houses: [] }

    // A performance group can sit anywhere in the sort order, so filter the full
    // list (already loaded for the counts) rather than only the pages shown so far,
    // applying the same search and sort client-side.
    let filtered = source
    if (filterRange !== 'all' && fullSource.length > 0) {
      const q = debouncedSearchQuery.trim().toLowerCase()
      const valueOf = (mp, key) =>
        key === 'allocatedAmount' ? (mp.allocatedAmount ?? mp.totalAllocated) : mp[key]
      filtered = fullSource
        .filter(mp => getUtilizationLevel(mp.utilizationPercentage) === filterRange)
        .filter(
          mp =>
            !q ||
            [mp.mpName, mp.name, mp.constituency, mp.state].some(v =>
              String(v || '')
                .toLowerCase()
                .includes(q)
            )
        )
        .sort((a, b) => {
          const av = valueOf(a, effectiveSortBy)
          const bv = valueOf(b, effectiveSortBy)
          const cmp =
            typeof av === 'string' || typeof bv === 'string'
              ? String(av || '').localeCompare(String(bv || ''))
              : (Number(av) || 0) - (Number(bv) || 0)
          return sortOrder === 'asc' ? cmp : -cmp
        })
    } else if (filterRange !== 'all') {
      filtered = filtered.filter(
        mp => getUtilizationLevel(mp.utilizationPercentage) === filterRange
      )
    }

    // Get unique houses for filters
    const uniqueHouses = [
      ...new Set(
        source
          .map(mp => mp.house)
          .filter((house): house is string => typeof house === 'string' && house.length > 0)
      ),
    ].sort()

    return {
      filteredMPs: filtered,
      houses: uniqueHouses,
    }
  }, [allMPs, mps, allMPsData, filterRange, debouncedSearchQuery, effectiveSortBy, sortOrder])

  // National statistics should depend on stable overview data to avoid re-renders on search
  const nationalStats = useMemo(() => {
    // When filtering a specific house, prefer overview stats
    if (uiHouse !== 'all') {
      const overviewStats = overviewData?.data
      if (overviewStats) {
        return {
          totalMPs: overviewStats.totalMPs,
          totalAllocated: overviewStats.totalAllocated,
          totalRecommendedAmount: overviewStats.totalRecommendedAmount,
          totalExpenditure: overviewStats.totalExpenditure,
          avgUtilization: overviewStats.utilizationPercentage,
          totalCompleted: overviewStats.totalWorksCompleted,
          utilizationDefinition: overviewStats.utilizationDefinition,
        }
      }
    }
    // Otherwise total the full MP list (loaded for the counts), never just the
    // pages shown so far, so the numbers don't change with screen size.
    const fullList: any[] = Array.isArray(allMPsData?.data) ? allMPsData.data : []
    const source = fullList.length > 0 ? fullList : allMPs.length > 0 ? allMPs : mps
    if (!source || source.length === 0) return null
    return {
      totalMPs: totalMPs,
      totalAllocated: source.reduce(
        (sum, mp) => sum + (mp.allocatedAmount || mp.totalAllocated || 0),
        0
      ),
      totalRecommendedAmount: source.reduce((sum, mp) => sum + (mp.totalRecommendedAmount || 0), 0),
      totalExpenditure: source.reduce((sum, mp) => sum + (mp.totalExpenditure || 0), 0),
      // Weighted by money (total recommended / total allocated), the same figure
      // the dashboard shows, not an average of per-MP percentages.
      avgUtilization: (() => {
        const allocated = source.reduce(
          (sum, mp) => sum + (mp.allocatedAmount || mp.totalAllocated || 0),
          0
        )
        const recommended = source.reduce((sum, mp) => sum + (mp.totalRecommendedAmount || 0), 0)
        return allocated > 0 ? Math.min((recommended / allocated) * 100, 100) : 0
      })(),
      totalCompleted: source.reduce((sum, mp) => sum + (mp.completedWorksCount || 0), 0),
      utilizationDefinition: source.some(
        mp => mp.utilizationDefinition === 'vendor_expenditure_legacy'
      )
        ? 'vendor_expenditure_legacy'
        : 'recommended_amount',
    }
  }, [overviewData, allMPsData, allMPs, mps, totalMPs])

  // Memoized static UI blocks
  const NationalStatsDisplay = useMemo(() => {
    return function NationalStatsDisplay({ stats, period }) {
      if (!stats) return null
      const legacy = stats.utilizationDefinition === 'vendor_expenditure_legacy'
      return (
        <StatGroup
          className="mt-4 sm:grid-cols-3 lg:grid-cols-5"
          items={[
            {
              label: 'Total MPs',
              labelAddon: (
                <InfoTooltip
                  content="Includes current and recent MPs with active MPLADS projects. Count may exceed current parliamentary seats due to ongoing multi-year projects from previous terms."
                  position="bottom"
                  size="small"
                />
              ),
              value: formatNumber(stats.totalMPs),
            },
            { label: 'Total Allocated', value: formatINRCompact(stats.totalAllocated) },
            {
              label: legacy ? 'Recorded Expenditure' : 'Amount Recommended',
              value: formatINRCompact(
                legacy ? stats.totalExpenditure : stats.totalRecommendedAmount
              ),
            },
            {
              label: legacy ? 'Expenditure Rate' : 'Fund utilization',
              value: `${stats.avgUtilization.toFixed(1)}%`,
            },
            { label: 'Works Completed', value: formatNumber(stats.totalCompleted) },
          ].map((item, i) => ({ ...item, hint: periodHint(period, i) }))}
        />
      )
    }
  }, [])

  const MemoNationalStatsDisplay = useMemo(() => memo(NationalStatsDisplay), [NationalStatsDisplay])

  const PerformanceInsights = useMemo(() => {
    return function PerformanceInsights({ data, active, onSelect }) {
      const items = Array.isArray(data) ? data : []
      const counts = { high: 0, medium: 0, low: 0 }
      items.forEach(mp => {
        counts[getUtilizationLevel(mp.utilizationPercentage)] += 1
      })
      return <PerformanceGroups counts={counts} active={active} onSelect={onSelect} />
    }
  }, [])

  const MemoPerformanceInsights = useMemo(() => memo(PerformanceInsights), [PerformanceInsights])

  // Removed unused formatCurrency function

  const formatNumber = num => {
    return new Intl.NumberFormat('en-IN').format(num || 0)
  }

  // The sort <select> always picks a field: names sort A→Z, numbers high→low.
  const handleSort = field => {
    setSortBy(field)
    setSortOrder(field === 'mpName' || field === 'constituency' ? 'asc' : 'desc')
    setPage(1)
  }

  const handleSearch = query => {
    setSearchQuery(sanitizeInput(query))
    setPage(1)
  }

  const handleFilterChange = (filterType, value) => {
    switch (filterType) {
      case 'range':
        setFilterRange(value)
        break
      case 'house':
        // Proxy to global filter context: map 'all' to 'Both Houses'
        updateFilter('house', value === 'all' ? 'Both Houses' : value)
        break
    }
    setPage(1)
  }

  const isInitialLoading = isLoading && !data?.data && allMPs.length === 0

  const seo = (
    <Seo
      title="All MPs: MP fund (MPLADS) spending by MP"
      description="How much has your MP spent? See every MP's fund (MPLADS) allocation, money spent and works completed, and filter by house or utilization."
      path="/mplads/mps"
      jsonLd={breadcrumbList([
        { name: 'Home', path: '/' },
        { name: 'MPLADS', path: '/mplads' },
        { name: 'Browse MPs', path: '/mplads/mps' },
      ])}
    />
  )

  if (isInitialLoading) {
    return (
      <div className="w-full">
        {seo}
        <div className="mb-5 space-y-2">
          <SkeletonLoader type="text" width="320px" height="2rem" />
          <SkeletonLoader type="text" width="260px" height="1rem" />
        </div>

        <div className="mb-5">
          <SkeletonLoader type="text" width="100%" height="40px" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <SkeletonLoader key={i} type="card" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="w-full">
        <ErrorDisplay error={error} onRetry={refetch} title="Unable to load MP data" />
      </div>
    )
  }

  const hasContextFilters = Boolean(searchQuery) || filterRange !== 'all' || uiHouse !== 'all'

  return (
    <div className="w-full min-w-0">
      {seo}
      <PageHeader
        title="Member of Parliament Fund Utilization"
        titleAddon={
          <InfoTooltip
            content="This dashboard shows comprehensive MPLADS fund utilization data for all MPs. Data includes current and recent MPs with active projects across multiple parliamentary sessions."
            position="bottom"
            size="medium"
          />
        }
        description="Browse and analyze individual MP performance across constituencies"
      >
        {nationalStats && <MemoNationalStatsDisplay stats={nationalStats} period={periodLabel} />}
      </PageHeader>

      {/* Performance groups: each card filters the list to that group */}
      <MemoPerformanceInsights
        data={allMPsData?.data || []}
        active={filterRange}
        onSelect={value => handleFilterChange('range', value)}
      />

      <FilterBar className="mb-5" aria-label="Filter and sort MPs">
        <FilterField label="Search" htmlFor="mps-search" hideLabel grow>
          <SearchField
            id="mps-search"
            placeholder="Search MPs, constituencies or states…"
            value={searchQuery}
            onValueChange={handleSearch}
            busy={isSearching}
          />
        </FilterField>

        <FilterField label="Utilization" htmlFor="mps-utilization" className="sm:w-48">
          <NativeSelect
            id="mps-utilization"
            value={filterRange}
            onChange={e => handleFilterChange('range', e.target.value)}
          >
            <option value="all">All MPs</option>
            {(['high', 'medium', 'low'] as const).map(level => (
              <option key={level} value={level}>
                {UTILIZATION_LEVEL_LABELS[level]} ({UTILIZATION_LEVEL_RANGES[level]})
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        <FilterField label="House" htmlFor="mps-house" className="sm:w-40">
          <NativeSelect
            id="mps-house"
            value={uiHouse}
            onChange={e => handleFilterChange('house', e.target.value)}
          >
            <option value="all">Both Houses</option>
            {houses.map(house => (
              <option key={house} value={house}>
                {house}
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        <FilterField label="Sort by" htmlFor="mps-sort" className="sm:w-48">
          <NativeSelect id="mps-sort" value={sortBy} onChange={e => handleSort(e.target.value)}>
            <option value="utilizationPercentage">Fund utilization</option>
            <option value="expenditurePercentage">Expenditure rate</option>
            <option value="completionRate">Completion rate</option>
            <option value="completedWorksCount">Works completed</option>
            <option value="allocatedAmount">Allocated amount</option>
            <option value="totalExpenditure">Recorded expenditure</option>
            <option value="mpName">MP name</option>
            <option value="constituency">Constituency</option>
          </NativeSelect>
        </FilterField>

        <FilterBarActions>
          <ViewToggle value={viewMode} onChange={setViewMode} />
        </FilterBarActions>
      </FilterBar>

      {/* MPs Grid/List */}
      <div>
        <ListHeading
          title={`All MPs (${formatNumber(filterRange !== 'all' ? filteredMPs.length : totalMPs)})`}
        >
          {filterRange !== 'all' && (
            <FilterChip
              onRemove={() => handleFilterChange('range', 'all')}
              removeLabel="Clear utilization filter"
            >
              {UTILIZATION_LEVEL_LABELS[filterRange]}
            </FilterChip>
          )}
          {uiHouse !== 'all' && (
            <FilterChip
              onRemove={() => handleFilterChange('house', 'all')}
              removeLabel="Clear house filter"
            >
              {uiHouse}
            </FilterChip>
          )}
          {searchQuery && (
            <FilterChip onRemove={() => handleSearch('')} removeLabel="Clear search">
              “{searchQuery}”
            </FilterChip>
          )}
        </ListHeading>

        {/* Results Feedback (only when loading, empty, or contextual search/filters active) */}
        {(isFetching || filteredMPs.length === 0 || hasContextFilters) && (
          <ResultsFeedback
            isLoading={isFetching}
            hasResults={filteredMPs.length > 0}
            totalResults={totalMPs}
            searchQuery={searchQuery}
            activeFilters={[
              ...(filterRange !== 'all' ? [`Utilization: ${filterRange}`] : []),
              ...(uiHouse !== 'all' ? [`House: ${uiHouse}`] : []),
            ]}
            onClearSearch={() => {
              setSearchQuery('')
              setPage(1)
              showInfoToast('Search cleared')
            }}
            onClearFilters={() => {
              setFilterRange('all')
              handleFilterChange('house', 'all')
              setPage(1)
              showInfoToast('All filters cleared')
            }}
            onRetry={refetch}
            resultType="MPs"
            showLoadingInline={false}
          />
        )}

        {filteredMPs.length > 0 && (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]'
                : 'flex flex-col gap-2'
            }
            ref={viewMode === 'grid' ? gridRef : null}
          >
            {filteredMPs.map((mp, index) => (
              <MPCard
                key={mp.id || mp._id || `${mp.mpName}-${mp.constituency}-${index}`}
                mp={mp}
                variant={viewMode}
              />
            ))}

            {/* Grid-aligned status and controls */}
            <LoadMore
              className="col-span-full mt-0 py-4"
              shown={filteredMPs.length}
              total={filterRange !== 'all' ? filteredMPs.length : totalMPs}
              noun="MPs"
              loading={isLoading}
              onLoadMore={() => setPage(p => Math.min(totalPages, p + 1))}
              canLoadMore={hasMore && filterRange === 'all'}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default MPList
