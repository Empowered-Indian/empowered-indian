import { useOverview, useMPSummary, useStateSummary } from '../../../hooks/useApi'
import { Link } from 'react-router-dom'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import ProjectStatusCards from '../components/Dashboard/ProjectStatusCards'
import SearchBar from '../components/Search/SearchBar'
import InfoTooltip from '../components/Common/InfoTooltip'
import ExportButton from '../components/Common/ExportButton'
import CollapsibleSection from '../components/Common/CollapsibleSection'
import ChartPlaceholder from '../components/Charts/ChartPlaceholder'
import { Amount, formatAmount, formatCount, formatPercent } from '@/components/common/data'
import ExportStatesListAsPdf from '../../../utils/exportStatesListAsPdf'
import { getUtilizationLevel } from '@/utils/utilization'
import { useFilters } from '../../../contexts/FilterContext'
import { getPeriodLabel } from '../../../utils/lsTerm'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ErrorState,
  LoadingState,
  PageHeader,
  StatGroup,
  type StatItem,
} from '@/components/common/page'
import Seo from '../../common/Seo'
import BrowseByState from '../../common/BrowseByState'
import { buildDashboardSeo } from '../../../utils/seoContent.js'

const DASHBOARD_SEO = buildDashboardSeo()

const StatePerformanceChart = lazy(() => import('../components/Charts/StatePerformanceChart'))
const MPPersonalityChart = lazy(() => import('../components/Charts/MPPersonalityChart'))
const StateAllocationChart = lazy(() => import('../components/Charts/StateAllocationChart'))

// Placeholder heights match the charts they stand in for, so nothing below them jumps.
const PERFORMANCE_CHART_HEIGHT = 420
const PERSONALITY_CHART_HEIGHT = 520
const ALLOCATION_CHART_HEIGHT = 560

const ProjectStatusSkeleton = () => (
  <div className="space-y-3" aria-hidden="true">
    <Skeleton className="h-5 w-48" />
    <Skeleton className="h-24 w-full rounded-xl" />
  </div>
)

const Dashboard = () => {
  const [chartsReady, setChartsReady] = useState(false)
  const chartsSectionRef = useRef<HTMLDivElement | null>(null)

  const { data, isLoading, error, refetch } = useOverview()
  const { data: mpData, isLoading: mpLoading } = useMPSummary(
    { limit: 800 },
    { enabled: chartsReady }
  )
  const {
    data: stateData,
    isLoading: stateLoading,
    error: stateError,
  } = useStateSummary({ limit: 50 }, { enabled: chartsReady })
  const { filters } = useFilters()
  const periodLabel =
    (filters?.house || 'Lok Sabha') === 'Lok Sabha'
      ? getPeriodLabel(filters?.lsTerm || 18)
      : filters?.house === 'Rajya Sabha'
        ? 'Rajya Sabha'
        : `Both Houses • ${getPeriodLabel(filters?.lsTerm || 18)}`

  useEffect(() => {
    if (chartsReady) return undefined

    let idleId: number | undefined
    let fallbackTimer: number | undefined
    let observer: IntersectionObserver | undefined

    const revealCharts = () => setChartsReady(true)
    const onUserIntent = () => revealCharts()

    if ('IntersectionObserver' in window && chartsSectionRef.current) {
      observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            revealCharts()
          }
        },
        { rootMargin: '300px 0px' }
      )
      observer.observe(chartsSectionRef.current)
    }

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(revealCharts, { timeout: 5000 })
    } else {
      fallbackTimer = window.setTimeout(revealCharts, 4500)
    }

    window.addEventListener('scroll', onUserIntent, { passive: true, once: true })
    window.addEventListener('pointerdown', onUserIntent, { passive: true, once: true })

    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', onUserIntent)
      window.removeEventListener('pointerdown', onUserIntent)
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId)
      }
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
    }
  }, [chartsReady])

  const overview = data?.data || {}
  const isInitialOverviewLoading = isLoading && !data
  const isLegacyUtilization = overview.utilizationDefinition === 'vendor_expenditure_legacy'

  const hint = (text: string) => <span className="block leading-snug">{text}</span>
  const tip = (label: string, content: string) => (
    <InfoTooltip content={content} label={`About ${label}`} position="top" size="small" />
  )

  const metrics: StatItem[] = [
    {
      label: 'Total allocated',
      value: <Amount value={overview.totalAllocated || 0} />,
      hint: hint('Total funds allocated to MPs'),
    },
    {
      label: 'Total expenditure',
      value: <Amount value={overview.totalExpenditure || 0} />,
      hint: hint('Vendor expenditure recorded for completed and ongoing works'),
    },
    {
      label: isLegacyUtilization ? 'Expenditure rate' : 'Fund utilization',
      value: formatPercent(overview.utilizationPercentage || 0),
      tone: isInitialOverviewLoading
        ? undefined
        : getUtilizationLevel(overview.utilizationPercentage),
      hint: hint(
        isLegacyUtilization
          ? 'Legacy snapshot: recorded expenditure as a share of allocation'
          : 'Share of allocation recommended by MPs'
      ),
      labelAddon: tip(
        'fund utilization',
        isLegacyUtilization
          ? 'A recommendation-based utilization snapshot is being refreshed. This temporary value is recorded vendor expenditure divided by allocation.'
          : 'MoSPI defines MP fund utilization as the total amount recommended by the MP divided by the allocated amount.'
      ),
    },
    ...(isLegacyUtilization
      ? []
      : [
          {
            label: 'Expenditure rate',
            value: formatPercent(overview.expenditurePercentage || 0),
            hint: hint('Vendor expenditure recorded as a share of allocation'),
            labelAddon: tip(
              'expenditure rate',
              'This is recorded expenditure: recorded expenditure released for completed and ongoing works divided by allocation. It is separate from MP fund utilization.'
            ),
          },
        ]),
    {
      label: 'Total MPs',
      value: formatCount(overview.totalMPs || 0),
      hint: hint('Number of MPs in the system'),
      labelAddon: tip(
        'total MPs',
        'Includes current and recent MPs with active MPLADS projects. Count may exceed current parliamentary seats due to ongoing multi-year projects from previous terms.'
      ),
    },
    {
      label: 'Works completed',
      value: formatCount(overview.totalWorksCompleted || 0),
      hint: hint(
        `Total completed projects, worth ${formatAmount(overview.completedWorksValue || 0)}`
      ),
    },
    {
      label: 'Works pending',
      value: formatCount(overview.pendingWorks || 0),
      hint: hint('Projects yet to be completed'),
    },
    {
      label: 'Ongoing-work payments',
      value: (
        <Amount value={overview.inProgressPayments || overview.totalInProgressPayments || 0} />
      ),
      hint: hint('Vendor payments linked to works not yet marked complete'),
      labelAddon: tip(
        'ongoing-work payments',
        'Amount paid to vendors for works that implementing agencies have not yet marked complete on the MoSPI portal.'
      ),
    },
  ].map(item =>
    isInitialOverviewLoading
      ? { ...item, value: <Skeleton className="my-1 h-5 w-24" aria-hidden="true" /> }
      : item
  )

  return (
    <div className="w-full">
      <Seo {...DASHBOARD_SEO} />
      <PageHeader
        title="MPLADS Dashboard"
        description="Overview of Member of Parliament Local Area Development Scheme"
        actions={<ExportButton variant="dropdown" label="Export Data" data={data} />}
      >
        <div className="mt-4 max-w-xl">
          <SearchBar placeholder="Search MPs, constituencies or states" />
        </div>
      </PageHeader>

      {error && !data ? (
        <ErrorState title="Unable to load dashboard data" onRetry={refetch} />
      ) : (
        <div className="space-y-5">
          <section aria-labelledby="national-totals" aria-busy={isInitialOverviewLoading}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 id="national-totals" className="font-sans text-base font-semibold">
                National totals
              </h2>
              <p className="text-xs text-muted-foreground">{periodLabel}</p>
            </div>
            <StatGroup items={metrics} className="sm:grid-cols-4 md:grid-cols-4 xl:grid-cols-4" />
          </section>

          {/* Charts load when they come near the screen (or once the browser is idle) */}
          <div className="space-y-5" ref={chartsSectionRef}>
            <CollapsibleSection
              title="Key Metrics Overview"
              subtitle="Visual representation of MPLADS performance metrics"
              defaultOpen={true}
            >
              <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:gap-8">
                <div className="min-w-0">
                  {chartsReady ? (
                    <Suspense fallback={<ChartPlaceholder height={PERFORMANCE_CHART_HEIGHT} />}>
                      <StatePerformanceChart
                        data={stateData?.data}
                        isLoading={stateLoading}
                        error={stateError}
                        title="States by Fund Utilization"
                      />
                    </Suspense>
                  ) : (
                    <ChartPlaceholder height={PERFORMANCE_CHART_HEIGHT} />
                  )}
                </div>
                <div className="min-w-0 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                  {!chartsReady ? (
                    <ChartPlaceholder height={PERSONALITY_CHART_HEIGHT} />
                  ) : mpLoading ? (
                    <LoadingState label="Loading MP data…" />
                  ) : (
                    <Suspense fallback={<ChartPlaceholder height={PERSONALITY_CHART_HEIGHT} />}>
                      <MPPersonalityChart data={mpData?.data || []} />
                    </Suspense>
                  )}
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Project Status"
              subtitle="Track the progress of MPLADS projects across different stages"
              defaultOpen={true}
            >
              {isInitialOverviewLoading ? (
                <ProjectStatusSkeleton />
              ) : (
                <div className="[&>section]:my-0 [&_h3]:font-sans">
                  <ProjectStatusCards
                    data={{
                      totalRecommended: overview.totalWorksRecommended || 0,
                      totalInProgress: overview.pendingWorks || 0,
                      totalCompleted: overview.totalWorksCompleted || 0,
                    }}
                  />
                </div>
              )}
            </CollapsibleSection>

            <CollapsibleSection
              title="State-wise Allocation"
              subtitle="Distribution of MPLADS funds across states and union territories"
              defaultOpen={false}
            >
              {stateLoading ? (
                <LoadingState label="Loading state allocation data…" />
              ) : !chartsReady ? (
                <ChartPlaceholder height={ALLOCATION_CHART_HEIGHT} />
              ) : (
                <Suspense fallback={<ChartPlaceholder height={ALLOCATION_CHART_HEIGHT} />}>
                  <StateAllocationChart data={stateData?.data} />
                </Suspense>
              )}
            </CollapsibleSection>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <section className="rounded-xl border bg-card p-4 sm:p-5">
              <h2 className="font-sans text-base font-semibold">About MPLADS</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
                The Member of Parliament Local Area Development Scheme (MPLADS) enables MPs to
                recommend development projects worth ₹5 crores annually in their constituencies.
                This dashboard provides transparency into how these funds are being utilized across
                India.
              </p>
              <p className="mt-2 text-sm">
                <Link
                  to="/mplads/guides/what-is-mplads"
                  className="font-medium text-primary no-underline hover:underline"
                >
                  What is MPLADS? How the MP fund works →
                </Link>
              </p>
            </section>

            <section className="rounded-xl border bg-card p-4 sm:p-5">
              <h2 className="font-sans text-base font-semibold">Quick Actions</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Button asChild variant="outline">
                  <Link to="/mplads/states">View All States</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/mplads/search">Search MPs</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link
                    to="/mplads/mps"
                    title="All MPs, sorted by fund utilization (highest first)"
                  >
                    View Top Performers
                  </Link>
                </Button>
                {stateData?.data?.length > 0 && (
                  <div className="[&>button]:w-full">
                    <ExportStatesListAsPdf filteredStates={stateData.data} />
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
      <BrowseByState className="mt-5" />
    </div>
  )
}

export default Dashboard
