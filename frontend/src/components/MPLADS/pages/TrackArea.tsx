import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MapPin } from 'lucide-react'
import { worksAPI } from '../../../services/api/works'
import { CACHE_TIMES } from '../../../utils/constants/api'
import ProjectListing from '../components/Projects/ProjectListing'
import Seo from '../../common/Seo'
import { breadcrumbList } from '../../../utils/seoContent.js'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FilterBar, FilterField, FilterBarActions } from '@/components/common/FilterBar'
import { PageHeader } from '@/components/common/page'

const TrackArea = () => {
  const [selectedConstituency, setSelectedConstituency] = useState('')
  const [selectedState, setSelectedState] = useState('')
  // Fetch constituencies
  const {
    data: constituenciesData,
    isLoading: constituenciesLoading,
    isError: constituenciesError,
    refetch: refetchConstituencies,
  } = useQuery({
    queryKey: ['constituencies', selectedState],
    queryFn: () => worksAPI.getConstituencies({ state: selectedState }),
    staleTime: CACHE_TIMES.WORKS,
    // Picking a constituency also sets the state, which refetches this list.
    // Keep the current options meanwhile so the selected value stays visible.
    placeholderData: keepPreviousData,
  })

  const fetchedConstituencies = constituenciesData?.data?.constituencies || []
  const states = constituenciesData?.data?.states || []

  // A constituency belongs to one state, so choosing another state clears it.
  const handleStateChange = value => {
    const nextState = value === 'all-states' ? '' : value
    if (nextState !== selectedState) setSelectedConstituency('')
    setSelectedState(nextState)
  }

  const handleReset = () => {
    setSelectedConstituency('')
    setSelectedState('')
  }

  // Create a stable unique key for each constituency option
  const makeOptionKey = (c, s) => `${c}|||${s}`
  const selectedKey =
    selectedConstituency && selectedState ? makeOptionKey(selectedConstituency, selectedState) : ''

  // The dropdown can only show a value that has a matching option, so make
  // sure the current selection is always one of them.
  const constituencies =
    selectedKey &&
    !fetchedConstituencies.some(
      item => makeOptionKey(item.constituency, item.state) === selectedKey
    )
      ? [{ constituency: selectedConstituency, state: selectedState }, ...fetchedConstituencies]
      : fetchedConstituencies

  return (
    <div className="w-full min-w-0">
      <Seo
        title="Find MPLADS projects in your area"
        description="Pick your constituency to see every MPLADS project recommended or completed there, with cost, year and payments."
        path="/mplads/track-area"
        jsonLd={breadcrumbList([
          { name: 'Home', path: '/' },
          { name: 'MPLADS', path: '/mplads' },
          { name: 'Find Projects', path: '/mplads/track-area' },
        ])}
      />
      <PageHeader
        className="mb-6"
        title="Find projects in my constituency"
        description="Pick your constituency to see every MPLADS work recommended or completed there."
      />

      <FilterBar className="mb-6 rounded-xl border bg-card p-4" aria-label="Choose constituency">
        <FilterField label="State" htmlFor="state" className="sm:w-60">
          <Select value={selectedState || 'all-states'} onValueChange={handleStateChange}>
            <SelectTrigger id="state">
              <SelectValue placeholder="All states" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all-states">All states</SelectItem>
              {states.map(state => (
                <SelectItem key={state} value={state}>
                  {state}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Constituency" htmlFor="constituency" grow>
          <Select
            value={selectedKey}
            disabled={constituenciesLoading || constituenciesError}
            onValueChange={value => {
              if (!value) {
                setSelectedConstituency('')
                return
              }
              const [cons, state] = value.split('|||')
              setSelectedConstituency(cons)
              // Always set state from the selected option to disambiguate duplicates
              setSelectedState(state || '')
            }}
            required
          >
            <SelectTrigger id="constituency">
              <SelectValue
                placeholder={
                  constituenciesLoading
                    ? 'Loading constituencies…'
                    : constituenciesError
                      ? 'Couldn’t load constituencies'
                      : 'Select a constituency'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {constituencies.map(item => (
                <SelectItem
                  key={`${item.constituency}-${item.state}`}
                  value={makeOptionKey(item.constituency, item.state)}
                >
                  {selectedState ? item.constituency : `${item.constituency} (${item.state})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        {constituenciesError && (
          <FilterBarActions>
            <Button type="button" variant="outline" onClick={() => refetchConstituencies()}>
              Retry
            </Button>
          </FilterBarActions>
        )}
        {!constituenciesError && (selectedState || selectedConstituency) && (
          <FilterBarActions>
            <Button type="button" variant="ghost" onClick={handleReset}>
              Reset
            </Button>
          </FilterBarActions>
        )}
      </FilterBar>

      {!selectedConstituency && (
        <div className="flex items-center gap-3 rounded-xl border border-dashed px-5 py-4 text-[0.9375rem] text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Choose a constituency above to see its projects. You can then filter them by year, cost
            and payment status.
          </p>
        </div>
      )}

      {selectedConstituency && (
        <section aria-labelledby="track-area-results">
          <h2 id="track-area-results" className="mb-3 text-xl text-foreground">
            Projects in {selectedConstituency}
          </h2>
          <ProjectListing
            key={`${selectedConstituency}|||${selectedState}`} // Force remount when constituency or state changes
            constituency={selectedConstituency}
            stateName={selectedState}
          />
        </section>
      )}
    </div>
  )
}

export default TrackArea
