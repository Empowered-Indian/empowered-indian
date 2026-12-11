import { useState, useMemo, useEffect } from 'react'
import { MapPin, Calendar, CreditCard } from 'lucide-react'
import { useCompletedWorks, useRecommendedWorks, useMPWorks } from '../../../../hooks/useApi'
import { sanitizeInput } from '../../../../utils/inputSanitization'
import PaymentDetailsModal from '../Common/PaymentDetailsModal'
import { formatINRCompact } from '../../../../utils/formatters'
import { useDebounce } from '../../../../hooks/useDebounce'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/common/data'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/common/page'
import { cn } from '@/lib/utils'
import { SearchField } from '@/components/ui/search-field'
import { NativeSelect } from '@/components/ui/native-select'
import { FilterBar, FilterField, FilterBarActions } from '@/components/common/FilterBar'

// Recommended-work status pill colours.
const STATUS_CLASSES: Record<string, string> = {
  approved: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  'in-progress': 'bg-blue-100 text-blue-800',
  rejected: 'bg-red-100 text-red-800',
}

// Cost buckets instead of a linear slider: almost all MPLADS works cost under
// ₹25 lakh, so a 0–₹5 crore slider put 98% of projects in its first 5%.
const COST_BUCKETS: Record<string, { label: string; min?: number; max?: number }> = {
  '': { label: 'Any cost' },
  'lt-1l': { label: 'Under ₹1 lakh', max: 100000 },
  '1l-5l': { label: '₹1–5 lakh', min: 100000, max: 500000 },
  '5l-25l': { label: '₹5–25 lakh', min: 500000, max: 2500000 },
  '25l-1cr': { label: '₹25 lakh – ₹1 crore', min: 2500000, max: 10000000 },
  'gt-1cr': { label: 'Over ₹1 crore', min: 10000000 },
}

// MPLADS data on the portal starts with the 17th Lok Sabha (2019).
const FIRST_DATA_YEAR = 2019
const YEAR_OPTIONS = Array.from(
  { length: new Date().getFullYear() - FIRST_DATA_YEAR + 1 },
  (_, i) => new Date().getFullYear() - i
)

const EMPTY_FILTERS = { search: '', year: '', cost: '', has_payments: '' }

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

type ProjectListingProps = {
  stateName?: string
  constituency?: string
  mpId?: string | number
  mpName?: string
  showFiltersDefault?: boolean
  className?: string
  mpSummary?: any
}

type SelectedPaymentWork = {
  workId?: any
  recommendationId?: any
  description?: string
  totalPaid?: number
  paymentCount?: number
} | null

const ProjectListing = ({
  stateName,
  constituency,
  mpId,
  mpName,
  className = '',
}: ProjectListingProps) => {
  // Note: Using only local filters in this component; global filters are not required here
  const [projectType, setProjectType] = useState('completed')
  const [currentPage, setCurrentPage] = useState(1)
  const [limit] = useState(20)
  const [localFilters, setLocalFilters] = useState(EMPTY_FILTERS)
  const [selectedPaymentWork, setSelectedPaymentWork] = useState<SelectedPaymentWork>(null)
  const debouncedSearch = useDebounce(localFilters.search, 300)

  // Reset filters when constituency changes to prevent persistent filter state
  useEffect(() => {
    setLocalFilters(EMPTY_FILTERS)
    setCurrentPage(1)
  }, [constituency, stateName, mpId])

  const costBucket = COST_BUCKETS[localFilters.cost] || COST_BUCKETS['']

  // Fetch data with proper server-side pagination
  const worksParams = {
    page: currentPage,
    limit: limit, // Use proper pagination instead of fetching all data
    state: stateName,
    constituency: constituency,
    // If constituency present, restrict to Lok Sabha projects explicitly
    ...(constituency ? { house: 'Lok Sabha' } : {}),
    // Remove sort parameter to use default backend sorting
    search: debouncedSearch,
    year: localFilters.year,
    min_cost: costBucket.min,
    max_cost: costBucket.max,
    has_payments: localFilters.has_payments !== '' ? localFilters.has_payments : undefined,
    // LS term is managed by hooks via FilterContext
  }

  // Add status parameter for MP-specific works API
  const mpWorksParams = {
    ...worksParams,
    status: projectType, // 'completed' or 'recommended'
  }

  // Use MP-specific API if mpId is provided, otherwise use general works API
  const {
    data: mpWorksData,
    isLoading: mpWorksLoading,
    isFetching: mpWorksFetching,
    error: mpWorksError,
  } = useMPWorks(mpId ? mpId : undefined, mpId ? mpWorksParams : undefined)

  const {
    data: completedData,
    isLoading: completedLoading,
    isFetching: completedFetching,
    error: completedError,
  } = useCompletedWorks(!mpId && projectType === 'completed' ? worksParams : undefined)

  const {
    data: recommendedData,
    isLoading: recommendedLoading,
    isFetching: recommendedFetching,
    error: recommendedError,
  } = useRecommendedWorks(!mpId && projectType === 'recommended' ? worksParams : undefined)

  // Remove this - backend now handles deduplication
  // const {
  //   data: completedWorksForFiltering
  // } = useMPWorks(
  //   mpId && projectType === 'recommended' ? mpId : undefined,
  //   mpId && projectType === 'recommended' ? { ...mpWorksParams, status: 'completed', limit: 100 } : undefined
  // );

  // Current data based on selected type
  const currentData = mpId
    ? mpWorksData
    : projectType === 'completed'
      ? completedData
      : recommendedData
  const isLoading = mpId
    ? mpWorksLoading
    : projectType === 'completed'
      ? completedLoading
      : recommendedLoading
  const isFetching = mpId
    ? mpWorksFetching
    : projectType === 'completed'
      ? completedFetching
      : recommendedFetching
  const error = mpId
    ? mpWorksError
    : projectType === 'completed'
      ? completedError
      : recommendedError
  const showInitialLoading = isLoading && !currentData
  const showInlineSpinner = isFetching && !showInitialLoading

  const rawProjects =
    currentData?.data?.works ||
    currentData?.data?.completedWorks ||
    currentData?.data?.recommendedWorks ||
    []

  // Backend now handles deduplication - no frontend filtering needed
  const projects = rawProjects

  const pagination = currentData?.data?.pagination || {}
  // Normalize pagination object - API returns 'pages' but we use 'totalPages'
  if (pagination.pages && !pagination.totalPages) {
    pagination.totalPages = pagination.pages
  }

  // Use server-side pagination and filtering
  const paginatedProjects = projects

  // Use server-provided pagination info
  const serverPagination = pagination

  // Use backend-provided statistics (total for all results, not just current page)
  const calculatedStats = useMemo(() => {
    // For MP-specific API, use summary data if available
    const backendSummary = currentData?.data?.summary

    if (mpId && backendSummary) {
      return {
        totalWorks: backendSummary.totalWorks,
        totalCost: backendSummary.totalCost,
      }
    }

    // For general works API (state page), use existing summary structure
    if (!mpId && currentData?.data?.summary) {
      return {
        totalWorks: currentData.data.summary.totalWorks,
        totalCost:
          currentData.data.summary.totalCost || currentData.data.summary.totalEstimatedCost,
      }
    }

    // Fallback to pagination count and current page cost (shouldn't happen now)
    const pageCost = paginatedProjects.reduce((sum, project) => {
      const cost =
        project.finalAmount ??
        project.recommendedAmount ??
        project.cost ??
        project.estimated_cost ??
        0
      return sum + (typeof cost === 'number' ? cost : parseFloat(cost) || 0)
    }, 0)

    return {
      totalWorks: serverPagination.totalCount || paginatedProjects.length,
      totalCost: pageCost,
    }
  }, [mpId, currentData, paginatedProjects, serverPagination])

  // Categories removed from filters for cleaner UI
  // const categories = useMemo(() => {
  //   if (!categoriesData?.data) return [];
  //   const categoryType = projectType === 'completed' ? 'completed' : 'recommended';
  //   return categoriesData.data[categoryType]?.categories || [];
  // }, [categoriesData, projectType]);

  const formatDate = dateString => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const handleFilterChange = (key, value) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }))
    setCurrentPage(1) // Reset to first page when filtering
  }

  const clearFilters = () => {
    setLocalFilters(EMPTY_FILTERS)
    setCurrentPage(1)
  }

  const hasActiveFilters = Object.values(localFilters).some(v => v !== '')

  const selectProjectType = type => {
    if (type === projectType) return
    setProjectType(type)
    setCurrentPage(1)
    // Every completed work has payments, so the payment filter only applies to recommended.
    if (type === 'completed') setLocalFilters(prev => ({ ...prev, has_payments: '' }))
  }

  const handlePageChange = page => {
    // Ensure page is within valid range for server-side pagination
    const maxPage = serverPagination.totalPages || serverPagination.pages || 1
    const validPage = Math.max(1, Math.min(page, maxPage))
    setCurrentPage(validPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const totalPages = serverPagination.totalPages || serverPagination.pages || 1
  const totalCount = serverPagination.totalCount || serverPagination.total || 0

  return (
    <div className={cn('min-w-0 rounded-xl border bg-card p-4 sm:p-5', className)}>
      {/* Header with tabs and summary */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <Tabs value={projectType} onValueChange={selectProjectType} className="w-full sm:w-auto">
          <TabsList aria-label="Project type" className="w-full sm:w-auto">
            <TabsTrigger value="completed" className="flex-1 sm:flex-none">
              Completed works
            </TabsTrigger>
            <TabsTrigger value="recommended" className="flex-1 sm:flex-none">
              Recommended works
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {!showInitialLoading && !error && (
          <dl className="flex w-full justify-between gap-6 sm:w-auto sm:justify-start">
            <div className="flex flex-col sm:items-end">
              <dt className="text-xs text-muted-foreground">Projects</dt>
              <dd className="num text-lg font-semibold text-foreground">
                {(calculatedStats.totalWorks || 0).toLocaleString('en-IN')}
              </dd>
            </div>
            <div className="flex flex-col sm:items-end">
              <dt className="text-xs text-muted-foreground">
                {projectType === 'completed' ? 'Total cost' : 'Estimated cost'}
              </dt>
              <dd className="num text-lg font-semibold text-foreground">
                {formatINRCompact(calculatedStats.totalCost)}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {/* Filters stay visible while loading or on error, so a filter can always be cleared */}
      <FilterBar className="mb-4 border-b pb-4" aria-label="Filter projects">
        <FilterField label="Search" htmlFor="pl-search" hideLabel grow>
          <SearchField
            id="pl-search"
            placeholder="Search projects…"
            value={localFilters.search}
            onValueChange={value => handleFilterChange('search', sanitizeInput(value))}
            busy={showInlineSpinner && !!localFilters.search}
          />
        </FilterField>

        <FilterField label="Year" htmlFor="pl-year" className="sm:w-36">
          <NativeSelect
            id="pl-year"
            value={localFilters.year}
            onChange={e => handleFilterChange('year', e.target.value)}
          >
            <option value="">All years</option>
            {YEAR_OPTIONS.map(year => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        <FilterField label="Project cost" htmlFor="pl-cost" className="sm:w-52">
          <NativeSelect
            id="pl-cost"
            value={localFilters.cost}
            onChange={e => handleFilterChange('cost', e.target.value)}
          >
            {Object.entries(COST_BUCKETS).map(([key, bucket]) => (
              <option key={key} value={key}>
                {bucket.label}
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        {projectType === 'recommended' && (
          <FilterField label="Payments" htmlFor="pl-payments" className="sm:w-44">
            <NativeSelect
              id="pl-payments"
              value={localFilters.has_payments}
              onChange={e => handleFilterChange('has_payments', e.target.value)}
            >
              <option value="">All projects</option>
              <option value="true">With payments</option>
              <option value="false">Without payments</option>
            </NativeSelect>
          </FilterField>
        )}

        {hasActiveFilters && (
          <FilterBarActions>
            <Button type="button" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          </FilterBarActions>
        )}
      </FilterBar>

      {/* Projects List */}
      <div
        className={cn('mb-4 transition-opacity', showInlineSpinner && 'opacity-60')}
        aria-busy={isFetching}
      >
        {showInitialLoading ? (
          <div
            className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground"
            role="status"
          >
            <Spinner className="h-6 w-6" />
            <p>Loading projects…</p>
          </div>
        ) : error ? (
          <div
            className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-destructive"
            role="alert"
          >
            <p>
              Couldn’t load projects. {hasActiveFilters ? 'Try clearing the filters, or ' : ''}try
              again in a moment.
            </p>
          </div>
        ) : paginatedProjects.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            <p>No {projectType} projects found for the selected filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
            {paginatedProjects.map((project, index) => (
              <article
                key={project._id || project.workId || String(index)}
                className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-primary/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                  <h3 className="min-w-[12rem] flex-1 break-words font-sans text-[0.9375rem] font-semibold leading-snug text-foreground">
                    {project.workDescription || project.work_description || project.description}
                  </h3>
                  <Badge variant="primary" className="max-w-full truncate">
                    {project.workCategory || project.category || 'Normal/Others'}
                  </Badge>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="num text-base font-semibold text-foreground">
                    {rupees.format(
                      project.finalAmount ||
                        project.recommendedAmount ||
                        project.cost ||
                        project.estimated_cost ||
                        0
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {project.ida ||
                        project.location ||
                        project.district ||
                        project.executingAgency}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {formatDate(
                        project.completedDate ||
                          project.recommendationDate ||
                          project.date ||
                          project.completion_date ||
                          project.recommended_date
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
                  <div className="flex min-w-0 flex-col">
                    <strong className="text-[0.8125rem] font-semibold text-foreground">
                      {mpName || project.mp_details?.name || project.mpName}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      {project.mp_details?.constituency || project.constituency}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {projectType === 'completed' && (project.workId || project.work_id) && (
                      <Button
                        variant="outline"
                        className="h-8 px-3 text-[0.8125rem]"
                        onClick={() =>
                          setSelectedPaymentWork({
                            workId: project.workId || project.work_id,
                            description:
                              project.workDescription ||
                              project.work_description ||
                              project.description,
                          })
                        }
                        title="View payment installments"
                      >
                        <CreditCard aria-hidden="true" />
                        Payments
                      </Button>
                    )}

                    {projectType === 'recommended' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {project.hasPayments && (
                          <Button
                            variant="outline"
                            className="h-8 px-3 text-[0.8125rem]"
                            onClick={() =>
                              setSelectedPaymentWork({
                                workId: project.workId,
                                recommendationId:
                                  project.recommendationId || project.recommendation_id,
                                description: project.work_description || project.workDescription,
                                totalPaid: project.totalPaid,
                                paymentCount: project.paymentCount,
                              })
                            }
                            title={`${formatINRCompact(project.totalPaid)} paid (${project.paymentCount} payments)`}
                          >
                            <CreditCard aria-hidden="true" />
                            {formatINRCompact(project.totalPaid)} paid
                          </Button>
                        )}

                        {project.status && (
                          <span
                            className={cn(
                              'whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-xs font-medium capitalize text-foreground',
                              STATUS_CLASSES[project.status.toLowerCase().replace(/\s+/g, '-')]
                            )}
                          >
                            {project.status}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {!showInitialLoading && !error && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          showEnds
          className="border-t pt-4"
          summary={`Showing ${(currentPage - 1) * limit + 1}–${Math.min(currentPage * limit, totalCount)} of ${totalCount.toLocaleString('en-IN')} projects`}
        />
      )}

      {/* Payment Details Modal */}
      {selectedPaymentWork && (
        <PaymentDetailsModal
          workId={selectedPaymentWork.workId}
          recommendationId={selectedPaymentWork.recommendationId}
          workDescription={selectedPaymentWork.description}
          onClose={() => setSelectedPaymentWork(null)}
        />
      )}
    </div>
  )
}

export default ProjectListing
