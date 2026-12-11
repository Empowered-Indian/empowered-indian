import React from 'react'
import { useState, useMemo } from 'react'
import { useStateSummary } from '../../../hooks/useApi'
import StateCard from '../components/States/StateCard'
import InfoTooltip from '../components/Common/InfoTooltip'
import SkeletonLoader from '../components/Common/SkeletonLoader'
import { formatINRCompact } from '../../../utils/formatters'
import { useFilters } from '../../../contexts/FilterContext'
import { getPeriodLabel } from '../../../utils/lsTerm'
import { sanitizeInput } from '../../../utils/inputSanitization'
import Seo from '../../common/Seo'
import { breadcrumbList } from '../../../utils/seoContent.js'
import StateCardList from '../components/States/StateCardList'
import ExportStatesListAsPdf from '../../../utils/exportStatesListAsPdf'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { NativeSelect } from '@/components/ui/native-select'
import { FilterBar, FilterField, FilterBarActions } from '@/components/common/FilterBar'
import { EmptyState, PageHeader, StatGroup } from '@/components/common/page'
import { ViewToggle, type ViewMode } from '@/components/common/ViewToggle'
import {
  getUtilizationLevel,
  UTILIZATION_LEVEL_LABELS,
  UTILIZATION_LEVEL_RANGES,
} from '../../../utils/utilization'
import { FilterChip, ListHeading, PerformanceGroups, periodHint } from './listPageParts'

const StateList = () => {
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('utilizationPercentage')
  const [sortOrder, setSortOrder] = useState('desc')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [filterRange, setFilterRange] = useState('all')

  const exportPdfRef = React.useRef(null)

  const updateExportPdfStates = newStates => {
    if (exportPdfRef.current && exportPdfRef.current.updateFilteredStates) {
      exportPdfRef.current.updateFilteredStates(newStates)
    }
  }

  // Fetch once; perform filter/sort client-side to avoid extra calls
  const { data, isLoading, error, refetch } = useStateSummary()

  const { filters } = useFilters()
  const periodLabel =
    (filters?.house || 'Lok Sabha') === 'Lok Sabha'
      ? getPeriodLabel(filters?.lsTerm || 18)
      : filters?.house === 'Rajya Sabha'
        ? 'Rajya Sabha'
        : `Both Houses • ${getPeriodLabel(filters?.lsTerm || 18)}`

  const states = useMemo(() => {
    return data?.data || []
  }, [data?.data])

  // Calculate national statistics and remove duplicates
  const { uniqueStates, nationalStats } = useMemo(() => {
    if (states.length === 0) return { uniqueStates: [], nationalStats: null }

    // Remove duplicates by state name
    const stateMap = new Map()
    states.forEach(state => {
      const stateName = state.state || state.name
      if (
        stateName &&
        (!stateMap.has(stateName) || state.mpCount > (stateMap.get(stateName).mpCount || 0))
      ) {
        stateMap.set(stateName, state)
      }
    })

    // Rank is always by utilization, whatever order the list is currently sorted in.
    const uniqueStates = Array.from(stateMap.values())
      .sort((a, b) => (b.utilizationPercentage || 0) - (a.utilizationPercentage || 0))
      .map((state, index) => ({ ...state, utilizationRank: index + 1 }))

    const totalAllocated = uniqueStates.reduce((sum, state) => sum + (state.totalAllocated || 0), 0)
    const totalExpenditure = uniqueStates.reduce(
      (sum, state) => sum + (state.totalExpenditure || 0),
      0
    )
    const totalRecommended = uniqueStates.reduce(
      (sum, state) => sum + (state.totalRecommendedAmount || 0),
      0
    )
    // Weighted by money, matching the dashboard: total recommended / total allocated.
    const avgUtilization =
      totalAllocated > 0 ? Math.min((totalRecommended / totalAllocated) * 100, 100) : 0
    const expenditureRate = totalAllocated > 0 ? (totalExpenditure / totalAllocated) * 100 : 0

    return {
      uniqueStates,
      nationalStats: {
        totalStates: uniqueStates.length,
        totalAllocated,
        totalExpenditure,
        avgUtilization,
        expenditureRate,
        utilizationDefinition: uniqueStates.some(
          state => state.utilizationDefinition === 'vendor_expenditure_legacy'
        )
          ? 'vendor_expenditure_legacy'
          : 'recommended_amount',
      },
    }
  }, [states])

  // Filter and sort states locally to avoid unnecessary API calls
  const filteredStates = useMemo(() => {
    let filtered = uniqueStates

    // Apply search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(state => {
        const stateName = (state.state || state.name || '').toLowerCase()
        return stateName.includes(q)
      })
    }

    // Apply performance filter
    if (filterRange !== 'all') {
      filtered = filtered.filter(
        state => getUtilizationLevel(state.utilizationPercentage) === filterRange
      )
    }

    // Apply sort locally
    const sorted = [...filtered].sort((a, b) => {
      const getVal = s => {
        switch (sortBy) {
          case 'name':
            return (s.state || s.name || '').toString()
          case 'totalAllocated':
            return Number(s.totalAllocated || 0)
          case 'totalExpenditure':
            return Number(s.totalExpenditure || 0)
          case 'totalWorksCompleted':
            return Number(s.totalWorksCompleted || 0)
          case 'utilizationPercentage':
          default:
            return Number(s.utilizationPercentage || 0)
        }
      }

      const va = getVal(a)
      const vb = getVal(b)

      if (sortBy === 'name') {
        // String compare
        const cmp = va.localeCompare(vb, undefined, { sensitivity: 'base' })
        return sortOrder === 'asc' ? cmp : -cmp
      }

      // Numeric compare
      const cmp = va - vb
      return sortOrder === 'asc' ? cmp : -cmp
    })

    return sorted
  }, [uniqueStates, searchQuery, filterRange, sortBy, sortOrder])

  // Currency formatting handled via formatINRCompact

  // The sort <select> always picks a field: names sort A→Z, numbers high→low.
  const handleSort = field => {
    setSortBy(field)
    setSortOrder(field === 'name' ? 'asc' : 'desc')
  }

  const seo = (
    <Seo
      title="MPLADS by state: MP fund spending in every state"
      description="How much have MPs spent in your state? Compare MP fund (MPLADS) allocation, spending and works completed across all states and UTs."
      path="/mplads/states"
      jsonLd={breadcrumbList([
        { name: 'Home', path: '/' },
        { name: 'MPLADS', path: '/mplads' },
        { name: 'Browse States', path: '/mplads/states' },
      ])}
    />
  )

  if (isLoading) {
    return (
      <div className="w-full">
        {seo}
        <div className="mb-5 space-y-2">
          <SkeletonLoader type="text" width="300px" height="2rem" />
          <SkeletonLoader type="text" width="400px" height="1rem" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <SkeletonLoader key={i} type="stat" />
            ))}
          </div>
        </div>

        <div className="mb-5">
          <SkeletonLoader type="text" width="100%" height="40px" />
        </div>

        <div className="mb-5 grid grid-cols-3 gap-3">
          {[1, 2, 3].map(i => (
            <SkeletonLoader key={i} type="card" />
          ))}
        </div>

        <SkeletonLoader type="text" width="150px" height="1.5rem" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <SkeletonLoader key={i} type="card" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div
        className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-muted-foreground"
        role="alert"
      >
        <p>Couldn’t load state data.</p>
        <Button type="button" variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  const levelCounts = {
    high: 0,
    medium: 0,
    low: 0,
  }
  uniqueStates.forEach(s => {
    levelCounts[getUtilizationLevel(s.utilizationPercentage)] += 1
  })

  return (
    <div className="w-full min-w-0">
      {seo}
      <PageHeader
        title="State-wise MPLADS Performance"
        titleAddon={
          <InfoTooltip
            content="This dashboard includes data from current and recent MPs with active MPLADS projects. MP counts may exceed current parliamentary seats due to ongoing multi-year projects from previous terms. Data spans multiple parliamentary sessions to show complete project lifecycles."
            position="bottom"
            size="medium"
          />
        }
        description="Comprehensive overview of fund utilization across all states and union territories"
      >
        {nationalStats && (
          <StatGroup
            className="mt-4 sm:grid-cols-2 lg:grid-cols-4"
            items={[
              { label: 'Total States/UTs', value: nationalStats.totalStates },
              { label: 'Total Allocated', value: formatINRCompact(nationalStats.totalAllocated) },
              {
                label: 'Recorded Expenditure',
                value: formatINRCompact(nationalStats.totalExpenditure),
              },
              {
                label:
                  nationalStats.utilizationDefinition === 'vendor_expenditure_legacy'
                    ? 'Expenditure Rate'
                    : 'Fund utilization',
                value: `${nationalStats.avgUtilization.toFixed(1)}%`,
              },
            ].map((item, i) => ({ ...item, hint: periodHint(periodLabel, i) }))}
          />
        )}
      </PageHeader>

      {/* Performance groups: each card filters the list to that group */}
      <PerformanceGroups counts={levelCounts} active={filterRange} onSelect={setFilterRange} />

      <FilterBar className="mb-5" aria-label="Filter and sort states">
        <FilterField label="Search" htmlFor="states-search" hideLabel grow>
          <SearchField
            id="states-search"
            placeholder="Filter states and UTs…"
            value={searchQuery}
            onValueChange={value => setSearchQuery(sanitizeInput(value))}
          />
        </FilterField>

        <FilterField label="Performance" htmlFor="states-performance" className="sm:w-48">
          <NativeSelect
            id="states-performance"
            value={filterRange}
            onChange={e => setFilterRange(e.target.value)}
          >
            <option value="all">All states</option>
            {(['high', 'medium', 'low'] as const).map(level => (
              <option key={level} value={level}>
                {UTILIZATION_LEVEL_LABELS[level]} ({UTILIZATION_LEVEL_RANGES[level]})
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        <FilterField label="Sort by" htmlFor="states-sort" className="sm:w-48">
          <NativeSelect id="states-sort" value={sortBy} onChange={e => handleSort(e.target.value)}>
            <option value="utilizationPercentage">Utilization %</option>
            <option value="totalAllocated">Total allocated</option>
            <option value="totalExpenditure">Recorded expenditure</option>
            <option value="totalWorksCompleted">Works completed</option>
            <option value="name">State name</option>
          </NativeSelect>
        </FilterField>

        <FilterBarActions>
          <ViewToggle value={viewMode} onChange={setViewMode} />
          {filteredStates.length > 0 && (
            <ExportStatesListAsPdf ref={exportPdfRef} filteredStates={filteredStates} />
          )}
        </FilterBarActions>
      </FilterBar>

      {/* States Grid/List */}
      <div>
        <ListHeading
          title={
            <>
              All States & UTs ({filteredStates.length}
              {filteredStates.length !== uniqueStates.length ? ` of ${uniqueStates.length}` : ''})
            </>
          }
        >
          {filterRange !== 'all' && (
            <FilterChip
              onRemove={() => setFilterRange('all')}
              removeLabel="Clear performance filter"
            >
              {UTILIZATION_LEVEL_LABELS[filterRange]}
            </FilterChip>
          )}
        </ListHeading>
        {filteredStates.length > 0 ? (
          <>
            {viewMode === 'list' ? (
              <StateCardList states={filteredStates} onSortedStatesChange={updateExportPdfStates} />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
                {filteredStates.map((state, index) => (
                  <StateCard
                    key={state._id || state.state || index}
                    state={{
                      ...state,
                      name: state.state || state.name || 'Unknown State',
                      rank: state.utilizationRank,
                      totalStates: uniqueStates.length,
                    }}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <EmptyState title="No states found matching your search." />
        )}
      </div>
    </div>
  )
}

export default StateList
