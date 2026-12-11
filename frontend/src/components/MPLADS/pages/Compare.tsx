import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChartColumn, ChevronLeft, ChevronRight, MapPin, Plus, X } from 'lucide-react'
import { useMPSummary, usePerformanceDistribution } from '../../../hooks/useApi'
import { useResponsive } from '../../../hooks/useMediaQuery'
import { sanitizeInput } from '../../../utils/inputSanitization'
import { mpladsAPI } from '../../../services/api/mplads'
import ComparisonBarChart from '../components/Charts/ComparisonBarChart'
import Seo from '@/components/common/Seo'
import { StatGroup } from '@/components/common/page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import {
  DataTable,
  UtilizationBadge,
  formatAmount,
  formatCount as formatCountShared,
  formatPercent,
} from '@/components/common/data'

const MAX_MPS = 4

// Exact rupees, as production shows them in the comparison (e.g. ₹9,80,00,000).
const formatCurrency = amount => formatAmount(amount || 0, 'exact')
const formatCount = n => formatCountShared(n || 0)
const completionPct = mp =>
  mp.recommendedWorksCount > 0
    ? `${((mp.completedWorksCount / mp.recommendedWorksCount) * 100).toFixed(1)}%`
    : '—'

// Unique key for an MP within the comparison
const getMPUniqueId = mp => `${mp.mpName}-${mp.constituency}-${mp.state}`

// Read ?mps=id1,id2 from the URL
const parseIds = (value: string | null) =>
  (value || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => /^[a-zA-Z0-9_-]{1,64}$/.test(s))
    .slice(0, MAX_MPS)

const sectionTitle = 'font-sans mb-4 text-lg font-semibold sm:text-xl'
const cardBox = 'rounded-xl border bg-card p-4 sm:p-5'

// Step pills: "1 Select first MP" / "2 Select second to compare"
const Step = ({
  index,
  label,
  state,
  compact,
}: {
  index: number
  label: string
  state: 'active' | 'complete' | 'idle'
  compact?: boolean
}) => (
  <div
    className={cn(
      'flex items-center gap-2 rounded-md border',
      compact ? 'h-7 px-2 text-xs' : 'px-3 py-2.5 text-[13px]',
      state === 'active' && 'border-blue-200 bg-blue-50 text-blue-700',
      state === 'complete' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
      state === 'idle' && 'bg-muted/50 text-muted-foreground'
    )}
    aria-current={state === 'active' ? 'step' : undefined}
  >
    {!compact && (
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
          state === 'active' && 'bg-blue-700',
          state === 'complete' && 'bg-emerald-700',
          state === 'idle' && 'bg-muted-foreground'
        )}
      >
        {index}
      </span>
    )}
    <span className="font-semibold">{label}</span>
  </div>
)

const Compare = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedMPs, setSelectedMPs] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showMPSelector, setShowMPSelector] = useState(false)
  const [currentComparisonIndex, setCurrentComparisonIndex] = useState(0)

  const { isMobile } = useResponsive()

  const comparisonContainerRef = useRef(null)
  const resultsRef = useRef(null)

  // Fetch MP data for search - always show results
  const { data: searchResults, isFetching: isSearching } = useMPSummary({
    search: searchQuery,
    limit: 50,
  })

  // Fetch performance distribution for benchmarking
  const { data: performanceData } = usePerformanceDistribution()

  // Keep the selection in the URL (?mps=id1,id2) so a reload or a shared link
  // shows the same comparison. On first load, fetch any MPs named in the URL.
  const [hydrated, setHydrated] = useState(() => parseIds(searchParams.get('mps')).length === 0)
  useEffect(() => {
    if (hydrated) return
    const ids = parseIds(searchParams.get('mps'))
    let cancelled = false
    Promise.all(
      ids.map(id =>
        mpladsAPI
          .getMPDetails(id)
          .then((res: any) => {
            const mp = res?.data?.mp
            return mp ? { ...mp, id: mp.id || id, mpName: mp.mpName || mp.name } : null
          })
          .catch(() => null)
      )
    ).then(list => {
      if (cancelled) return
      const seen = new Set()
      setSelectedMPs(
        list.filter(mp => {
          if (!mp || seen.has(getMPUniqueId(mp))) return false
          seen.add(getMPUniqueId(mp))
          return true
        })
      )
      setHydrated(true)
    })
    return () => {
      cancelled = true
    }
    // Runs once for the ids present when the page opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const ids = selectedMPs.map(mp => mp.id).filter(Boolean)
    const current = searchParams.get('mps') || ''
    const next = ids.join(',')
    if (current === next) return
    const params = new URLSearchParams(searchParams)
    if (next) params.set('mps', next)
    else params.delete('mps')
    setSearchParams(params, { replace: true })
  }, [hydrated, selectedMPs, searchParams, setSearchParams])

  const comparisonUsesVendorPayments = selectedMPs.some(
    mp => mp.utilizationDefinition === 'vendor_expenditure_legacy'
  )
  const comparisonLabel = comparisonUsesVendorPayments ? 'Expenditure Rate' : 'Fund Utilization'
  const getComparisonPercentage = mp =>
    comparisonUsesVendorPayments
      ? (mp.expenditurePercentage ?? mp.utilizationPercentage ?? 0)
      : (mp.utilizationPercentage ?? 0)

  const addMPToComparison = mp => {
    const mpId = getMPUniqueId(mp)
    const isAlreadySelected = selectedMPs.some(selected => getMPUniqueId(selected) === mpId)
    if (!isAlreadySelected && selectedMPs.length < MAX_MPS) {
      setSelectedMPs(prev => [...prev, mp])
    }
  }

  const removeMPFromComparison = mpToRemove => {
    const mpId = getMPUniqueId(mpToRemove)
    const next = selectedMPs.filter(mp => getMPUniqueId(mp) !== mpId)
    setSelectedMPs(next)
    setCurrentComparisonIndex(i => Math.min(i, Math.max(next.length - 1, 0)))
  }

  const clearAllSelections = () => {
    setSelectedMPs([])
    setCurrentComparisonIndex(0)
  }

  const handleCompare = () => {
    setShowMPSelector(false)
    setSearchQuery('')
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const openMPSelector = () => setShowMPSelector(true)

  const closeMPSelector = () => {
    setShowMPSelector(false)
    setSearchQuery('') // Reset search when closing
  }

  const getAverageUtilization = () => {
    if (selectedMPs.length === 0) return 0
    const total = selectedMPs.reduce((sum, mp) => sum + getComparisonPercentage(mp), 0)
    return total / selectedMPs.length
  }

  const getNationalAverage = () => performanceData?.data?.averageUtilization || 75 // Fallback

  const comparisonSeries = [
    {
      name: `${comparisonLabel} %`,
      data: selectedMPs.map(getComparisonPercentage),
    },
    ...(!comparisonUsesVendorPayments
      ? [
          {
            name: 'National Average',
            data: selectedMPs.map(() => getNationalAverage()),
          },
        ]
      : []),
  ]

  // Mobile navigation
  const navigateComparison = direction => {
    if (direction === 'prev' && currentComparisonIndex > 0) {
      setCurrentComparisonIndex(currentComparisonIndex - 1)
    } else if (direction === 'next' && currentComparisonIndex < selectedMPs.length - 1) {
      setCurrentComparisonIndex(currentComparisonIndex + 1)
    }
  }

  // Touch handling for mobile swipe
  const [touchStart, setTouchStart] = useState(null)
  const [touchEnd, setTouchEnd] = useState(null)

  const handleTouchStart = e => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const handleTouchMove = e => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return
    const distance = touchStart - touchEnd
    const minSwipeDistance = 50
    if (distance > minSwipeDistance) navigateComparison('next')
    else if (distance < -minSwipeDistance) navigateComparison('prev')
  }

  const stepState = (n: 1 | 2): 'active' | 'complete' | 'idle' =>
    n === 1
      ? selectedMPs.length === 0
        ? 'active'
        : 'complete'
      : selectedMPs.length >= 2
        ? 'complete'
        : selectedMPs.length === 1
          ? 'active'
          : 'idle'

  const stepHint =
    selectedMPs.length === 0
      ? 'Select your first MP to compare'
      : selectedMPs.length === 1
        ? 'Select one more to compare'
        : 'You can add more or start comparing'

  const resultsList = searchResults?.data ?? []
  const averageUtil = getAverageUtilization()
  const nationalAverage = getNationalAverage()
  const vsNational = averageUtil - nationalAverage
  const restoring = !hydrated

  const chips = (
    <ul className="flex min-w-0 max-w-full flex-wrap gap-2" aria-label="Selected MPs">
      {selectedMPs.map(mp => (
        <li
          key={getMPUniqueId(mp)}
          className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border bg-card py-1 pl-2.5 pr-1"
        >
          <span className="truncate text-xs font-semibold text-foreground">
            {mp.mpName} · {mp.constituency}
          </span>
          <button
            type="button"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => removeMPFromComparison(mp)}
            aria-label={`Remove ${mp.mpName}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )

  const compareActions = (
    <div className="flex gap-2">
      <Button onClick={handleCompare} disabled={selectedMPs.length < 2}>
        Compare
      </Button>
      <Button variant="outline" onClick={clearAllSelections} disabled={selectedMPs.length === 0}>
        Clear
      </Button>
    </div>
  )

  const removeButton = mp => (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0 text-muted-foreground hover:text-foreground"
      onClick={() => removeMPFromComparison(mp)}
      aria-label={`Remove ${mp.mpName}`}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </Button>
  )

  const currentMP = selectedMPs[currentComparisonIndex]

  return (
    <div className="w-full p-4 md:p-6">
      <Seo
        title="Compare MPs: MP fund (MPLADS) spending side by side"
        description="Compare how much MPs were allocated, spent and completed from their MP fund (MPLADS)."
        path="/mplads/compare"
      />

      <div className="mb-8">
        <h1 className="mb-2 text-2xl sm:text-3xl">Compare Constituencies</h1>
        <p className="text-base text-muted-foreground">
          Compare performance and fund utilization across different constituencies and MPs
        </p>
      </div>

      <div className="mb-8">
        <h2 className="font-sans text-xl font-semibold">
          {isMobile
            ? `Compare MPs (${selectedMPs.length}/${MAX_MPS})`
            : `Select MPs to Compare (Max ${MAX_MPS})`}
        </h2>
        <div
          className="mb-3 mt-2 grid grid-cols-2 gap-2"
          role="group"
          aria-label="Comparison selection steps"
        >
          <Step index={1} label="Select first MP/Constituency" state={stepState(1)} />
          <Step index={2} label="Select second to compare" state={stepState(2)} />
        </div>

        {restoring && (
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            Loading selected MPs…
          </p>
        )}

        {selectedMPs.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            {chips}
            {compareActions}
          </div>
        )}

        {isMobile && selectedMPs.length > 0 ? (
          /* Mobile MP carousel */
          <div
            className="mb-6 overflow-hidden rounded-xl border bg-card"
            aria-roledescription="carousel"
            aria-label="Selected MPs"
          >
            <div className="flex items-center justify-between border-b bg-muted/40 p-3">
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-full"
                onClick={() => navigateComparison('prev')}
                disabled={currentComparisonIndex === 0}
                aria-label="Previous MP"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <div className="num flex items-center gap-2 font-semibold" aria-live="polite">
                <span className="text-lg text-primary">{currentComparisonIndex + 1}</span>
                <span className="text-sm text-muted-foreground">of</span>
                <span className="text-base text-muted-foreground">{selectedMPs.length}</span>
              </div>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-full"
                onClick={() => navigateComparison('next')}
                disabled={currentComparisonIndex === selectedMPs.length - 1}
                aria-label="Next MP"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div
              className="touch-pan-y"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              ref={comparisonContainerRef}
            >
              {currentMP && (
                <div className="flex min-h-[7.5rem] items-center gap-3 p-5">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-foreground">{currentMP.mpName}</div>
                    <div className="text-sm text-muted-foreground">
                      {currentMP.constituency}, {currentMP.state}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {currentMP.party ? `${currentMP.party} • ` : ''}
                      {currentMP.house}
                    </div>
                  </div>
                  {removeButton(currentMP)}
                </div>
              )}
            </div>

            <div className="flex justify-center gap-1 border-t bg-muted/40 px-3 py-2">
              {selectedMPs.map((mp, index) => (
                <button
                  key={getMPUniqueId(mp)}
                  type="button"
                  className="group flex h-6 w-6 items-center justify-center rounded-full"
                  onClick={() => setCurrentComparisonIndex(index)}
                  aria-label={`View MP ${index + 1}: ${mp.mpName}`}
                  aria-current={index === currentComparisonIndex ? 'true' : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-2 w-2 rounded-full',
                      index === currentComparisonIndex
                        ? 'bg-primary'
                        : 'bg-muted-foreground/40 group-hover:bg-muted-foreground'
                    )}
                  />
                </button>
              ))}
            </div>

            {selectedMPs.length > 1 && (
              <p className="border-t bg-muted/40 p-2 text-center text-xs text-muted-foreground">
                Swipe left or right to view other MPs
              </p>
            )}
          </div>
        ) : (
          /* Desktop MP cards */
          (selectedMPs.length > 0 || !isMobile) && (
            <div className="flex flex-wrap gap-4">
              {selectedMPs.map(mp => (
                <div
                  key={getMPUniqueId(mp)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card p-4 sm:w-[280px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-foreground" title={mp.mpName}>
                      {mp.mpName}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {mp.constituency}, {mp.state}
                    </div>
                    <div className="text-xs text-muted-foreground">{mp.house}</div>
                  </div>
                  {removeButton(mp)}
                </div>
              ))}

              {selectedMPs.length < MAX_MPS && (
                <Button
                  variant="outline"
                  className="h-auto min-h-20 w-full gap-2 border-dashed bg-muted/40 sm:w-[200px]"
                  onClick={openMPSelector}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add MP</span>
                </Button>
              )}
            </div>
          )
        )}

        {/* Mobile add MP button */}
        {isMobile && selectedMPs.length < MAX_MPS && (
          <Button className="mt-4 h-12 w-full gap-2 text-base" onClick={openMPSelector}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add {selectedMPs.length === 0 ? 'First' : 'Another'} MP</span>
          </Button>
        )}
      </div>

      <Dialog
        open={showMPSelector}
        onOpenChange={open => (open ? openMPSelector() : closeMPSelector())}
      >
        {/* Fixed height so the pop-up does not jump while results load. */}
        <DialogContent className="flex h-[min(44rem,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] max-w-[600px] flex-col gap-4 rounded-xl p-0 sm:rounded-xl">
          <DialogHeader className="border-b px-5 py-4 text-left sm:px-6">
            <DialogTitle className="pr-8 font-sans text-xl font-semibold">
              Search and Select MP
            </DialogTitle>
            <DialogDescription className="sr-only">
              {stepHint}. {selectedMPs.length} of {MAX_MPS} selected.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 px-5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <Step index={1} label="Step 1" state={stepState(1)} compact />
              <Step index={2} label="Step 2" state={stepState(2)} compact />
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {stepHint}
              </span>
            </div>
            <SearchField
              value={searchQuery}
              onValueChange={v => setSearchQuery(sanitizeInput(v))}
              placeholder="Search by MP name, constituency, or state..."
              busy={isSearching}
              className="text-base sm:text-sm"
            />
            {selectedMPs.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {chips}
                {compareActions}
              </div>
            )}
          </div>

          <div
            className="min-h-0 flex-1 overflow-y-auto border-t px-3 py-3 sm:px-4"
            aria-busy={isSearching || undefined}
          >
            {resultsList.length === 0 && !isSearching && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No MPs match your search.
              </p>
            )}
            <ul className="space-y-2">
              {resultsList.map((mp, index) => {
                const mpId = getMPUniqueId(mp)
                const isAlreadySelected = selectedMPs.some(
                  selected => getMPUniqueId(selected) === mpId
                )
                const canSelect = !isAlreadySelected && selectedMPs.length < MAX_MPS
                return (
                  <li key={`${mpId}-${index}`}>
                    <button
                      type="button"
                      aria-pressed={isAlreadySelected}
                      disabled={!canSelect && !isAlreadySelected}
                      onClick={() =>
                        isAlreadySelected ? removeMPFromComparison(mp) : addMPToComparison(mp)
                      }
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors sm:p-4',
                        isAlreadySelected
                          ? 'border-emerald-200 bg-emerald-50'
                          : 'bg-card hover:border-primary/50 hover:bg-muted/40',
                        'disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-60'
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-foreground">{mp.mpName}</span>
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {mp.constituency}, {mp.state}
                          </span>
                        </span>
                        <span className="block text-xs text-muted-foreground">{mp.house}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="num text-sm font-medium text-foreground">
                          {mp.utilizationPercentage?.toFixed(1) || 0}% utilization
                        </span>
                        {isAlreadySelected && <Badge variant="high">Selected</Badge>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </DialogContent>
      </Dialog>

      {selectedMPs.length > 0 && (
        <div className="mb-8 space-y-8">
          <StatGroup
            items={[
              { label: 'MPs Selected', value: selectedMPs.length },
              { label: `Average ${comparisonLabel}`, value: `${averageUtil.toFixed(1)}%` },
              ...(!comparisonUsesVendorPayments
                ? [
                    {
                      label: 'vs National Average',
                      value: `${vsNational.toFixed(1)}%`,
                      tone: (vsNational > 0 ? 'high' : 'low') as 'high' | 'low',
                    },
                  ]
                : []),
            ]}
          />

          <div ref={resultsRef} className="scroll-mt-20 space-y-8">
            {isMobile ? (
              /* Mobile: chart, then one card per MP */
              <div className="flex flex-col gap-6">
                <section className={cardBox}>
                  <h2 className="font-sans mb-4 text-lg font-semibold">
                    {comparisonLabel} Comparison
                  </h2>
                  <ComparisonBarChart
                    data={{
                      categories: selectedMPs.map(mp => `${mp.mpName}\n${mp.constituency}`),
                      series: comparisonSeries,
                    }}
                  />
                </section>

                <section className="flex flex-col gap-4">
                  <h2 className="font-sans text-lg font-semibold">Detailed Comparison</h2>
                  {selectedMPs.map(mp => {
                    const pct = getComparisonPercentage(mp)
                    return (
                      <div key={getMPUniqueId(mp)} className={cardBox}>
                        <div className="mb-4 flex items-start justify-between gap-3 border-b pb-4">
                          <div className="min-w-0">
                            <h4 className="font-sans text-lg font-semibold">{mp.mpName}</h4>
                            <p className="text-sm text-muted-foreground">{mp.constituency}</p>
                          </div>
                          <UtilizationBadge value={pct} showValue className="text-sm" />
                        </div>
                        <dl className="grid grid-cols-2 gap-4">
                          {[
                            ['Allocated', formatCurrency(mp.allocatedAmount)],
                            [
                              comparisonUsesVendorPayments ? 'Recorded Expenditure' : 'Recommended',
                              formatCurrency(
                                comparisonUsesVendorPayments
                                  ? mp.totalExpenditure
                                  : mp.totalRecommendedAmount
                              ),
                            ],
                            ['Works Completed', formatCount(mp.completedWorksCount)],
                            ['Completion Rate', completionPct(mp)],
                          ].map(([label, value]) => (
                            <div key={label} className="min-w-0">
                              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                              <dd className="num mt-0.5 text-[0.9375rem] font-semibold text-foreground">
                                {value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )
                  })}
                </section>
              </div>
            ) : (
              /* Desktop: chart, then table */
              <>
                <section className={cardBox}>
                  <h2 className={sectionTitle}>MP {comparisonLabel} Comparison</h2>
                  <ComparisonBarChart
                    data={{
                      categories: selectedMPs.map(mp => `${mp.mpName}\n${mp.constituency}`),
                      series: comparisonSeries,
                    }}
                  />
                </section>

                <section>
                  <h2 className={sectionTitle}>Detailed Comparison</h2>
                  <DataTable
                    caption="Detailed comparison of the selected MPs"
                    className="[&_table]:min-w-[860px]"
                    rows={selectedMPs}
                    rowKey={mp => getMPUniqueId(mp)}
                    columns={[
                      {
                        key: 'mp',
                        header: 'MP / Constituency',
                        cell: mp => (
                          <>
                            <div className="font-semibold text-foreground">{mp.mpName}</div>
                            <div className="text-xs text-muted-foreground">{mp.constituency}</div>
                          </>
                        ),
                      },
                      {
                        key: 'allocated',
                        header: 'Allocated Amount',
                        numeric: true,
                        cell: mp => formatCurrency(mp.allocatedAmount),
                      },
                      {
                        key: 'second',
                        header: comparisonUsesVendorPayments
                          ? 'Recorded Expenditure'
                          : 'Recommended Amount',
                        numeric: true,
                        cell: mp =>
                          formatCurrency(
                            comparisonUsesVendorPayments
                              ? mp.totalExpenditure
                              : mp.totalRecommendedAmount
                          ),
                      },
                      {
                        key: 'pct',
                        header: `${comparisonLabel} %`,
                        numeric: true,
                        cell: mp => (
                          <UtilizationBadge value={getComparisonPercentage(mp)} showValue />
                        ),
                      },
                      {
                        key: 'exp',
                        header: comparisonUsesVendorPayments
                          ? 'Recommendation Data'
                          : 'Recorded Expenditure %',
                        numeric: true,
                        cell: mp =>
                          comparisonUsesVendorPayments
                            ? 'Refreshing'
                            : formatPercent(mp.expenditurePercentage || 0),
                      },
                      {
                        key: 'done',
                        header: 'Completed Works',
                        numeric: true,
                        cell: mp => formatCount(mp.completedWorksCount),
                      },
                      {
                        key: 'rec',
                        header: 'Recommended Works',
                        numeric: true,
                        cell: mp => formatCount(mp.recommendedWorksCount),
                      },
                      {
                        key: 'rate',
                        header: 'Completion Rate',
                        numeric: true,
                        cell: mp => completionPct(mp),
                      },
                    ]}
                  />
                </section>
              </>
            )}
          </div>

          <section>
            <h2 className={sectionTitle}>Key Insights</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4">
              {(() => {
                const highest = selectedMPs.reduce((max, mp) =>
                  getComparisonPercentage(mp) > getComparisonPercentage(max) ? mp : max
                )
                const mostWorks = selectedMPs.reduce((max, mp) =>
                  (mp.completedWorksCount || 0) > (max.completedWorksCount || 0) ? mp : max
                )
                const aboveAvg = selectedMPs.filter(
                  mp => (mp.utilizationPercentage || 0) > nationalAverage
                ).length
                const insights = [
                  {
                    title: `Highest ${comparisonLabel}`,
                    mp: highest.mpName,
                    value: `${getComparisonPercentage(highest).toFixed(1)}%`,
                    context: `Highest ${comparisonLabel.toLowerCase()}`,
                  },
                  {
                    title: 'Most Works Completed',
                    mp: mostWorks.mpName,
                    value: `${formatCount(mostWorks.completedWorksCount)} works`,
                    context: 'Highest number of development projects delivered',
                  },
                  ...(!comparisonUsesVendorPayments
                    ? [
                        {
                          title: 'Above National Average',
                          mp: null,
                          value: `${aboveAvg} of ${selectedMPs.length}`,
                          context: `MPs performing better than national average (${nationalAverage.toFixed(1)}%)`,
                        },
                      ]
                    : []),
                ]
                return insights.map(item => (
                  <div key={item.title} className={cardBox}>
                    <h4 className="font-sans mb-3 text-sm font-semibold text-muted-foreground">
                      {item.title}
                    </h4>
                    {item.mp && <div className="mb-1 font-semibold text-foreground">{item.mp}</div>}
                    <div className="num mb-1 text-xl font-bold text-emerald-700">{item.value}</div>
                    <div className="text-xs text-muted-foreground">{item.context}</div>
                  </div>
                ))
              })()}
            </div>
          </section>
        </div>
      )}

      {selectedMPs.length === 0 && !restoring && (
        <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center">
            <ChartColumn className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <h2 className="font-sans mb-2 mt-4 text-2xl font-semibold">Start Comparing</h2>
            <p className="mb-6 text-base text-muted-foreground">
              Select MPs from the search above to compare their performance and fund utilization
            </p>
            <Button className="gap-2" onClick={openMPSelector}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First MP
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default Compare
