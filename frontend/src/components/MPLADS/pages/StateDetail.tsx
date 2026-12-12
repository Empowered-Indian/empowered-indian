import { lazy, Suspense, useState, useEffect, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowDownUp, CircleAlert } from 'lucide-react'
import { useMPSummary, useStateSummary } from '../../../hooks/useApi'
import ChartPlaceholder from '../components/Charts/ChartPlaceholder'
import ProjectListing from '../components/Projects/ProjectListing'
import MPCard from '../components/MPs/MPCard'
import { getUtilizationLevel } from '../../../utils/utilization'
import { buildMPSlugHuman, normalizeMPSlug } from '../../../utils/slug'
import { useFilters } from '../../../contexts/FilterContext'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState, LoadingState, Section } from '@/components/common/page'
import { EntityHeader } from '@/components/common/page/EntityHeader'
import { FilterBar, FilterField } from '@/components/common/FilterBar'
import {
  Amount,
  DataTable,
  formatCount,
  type Column,
  type SortState,
} from '@/components/common/data'
import {
  BackLink,
  DetailRows,
  KeyFigures,
  ProgressRow,
  UtilizationInfo,
  toneText,
  useTabParam,
} from '../components/Detail/DetailParts'
import {
  PERSONALITY_CHART_HEIGHT,
  PERSONALITY_FOOTER_HEIGHT,
} from '../components/Detail/chartSizes'
import Seo from '../../common/Seo'
import { buildStateSeo, buildStateNotFoundSeo, buildStateSlug } from '../../../utils/seoContent.js'

// ECharts is heavy, so the chart loads after the page content renders.
const MPPersonalityDistribution = lazy(
  () => import('../components/Charts/MPPersonalityDistribution')
)
// Same footprint as MPPersonalityDistribution (chart + "Total MPs Analyzed" footer).
const personalityPlaceholderHeight = (isMobile: boolean) =>
  (isMobile ? PERSONALITY_CHART_HEIGHT.mobile : PERSONALITY_CHART_HEIGHT.desktop) +
  PERSONALITY_FOOTER_HEIGHT

const STATE_TABS = ['overview', 'mps', 'projects'] as const

type SortField = 'name' | 'constituency' | 'house' | 'allocated' | 'utilized' | 'utilization'

const SORT_LABELS: Record<SortField, string> = {
  utilization: 'Utilization %',
  allocated: 'Allocated Amount',
  utilized: 'Recommended Amount',
  name: 'MP Name',
  constituency: 'Constituency',
  house: 'House',
}

const TEXT_FIELDS: string[] = ['name', 'constituency', 'house']
const defaultOrder = (field: string) => (TEXT_FIELDS.includes(field) ? 'asc' : 'desc')

const StateDetail = () => {
  const { stateId } = useParams()
  const { filters } = useFilters()
  const [activeTab, setActiveTab] = useTabParam(STATE_TABS)
  const [isMobile, setIsMobile] = useState(false)
  const [touchStart, setTouchStart] = useState({ x: 0, y: 0 })
  const [touchEnd, setTouchEnd] = useState({ x: 0, y: 0 })
  const [sort, setSort] = useState<{ key: SortField; order: 'asc' | 'desc' }>({
    key: 'utilization',
    order: 'desc',
  })

  // Convert URL parameter back to proper state name
  const properStateName = stateId
    ?.replace(/-/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

  // Fetch state summary data
  const { data: stateData, isLoading: stateLoading } = useStateSummary({
    state: properStateName,
  })

  // Fetch MPs data for this state
  const { data: mpsData, isLoading: mpsLoading } = useMPSummary({
    state: properStateName,
    limit: 200, // Increased to accommodate all MPs from any state (UP has 119, highest in India)
  })

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Swipe left/right on the tab bar to move between tabs on phones.
  const handleTouchStart = e => {
    if (isMobile) setTouchStart({ x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY })
  }
  const handleTouchMove = e => {
    if (isMobile) setTouchEnd({ x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY })
  }
  const handleTouchEnd = () => {
    if (!isMobile || !touchStart || !touchEnd) return
    const distanceX = touchStart.x - touchEnd.x
    const distanceY = touchStart.y - touchEnd.y
    const currentIndex = STATE_TABS.indexOf(activeTab as (typeof STATE_TABS)[number])
    if (distanceX > 50 && Math.abs(distanceY) < 100 && currentIndex < STATE_TABS.length - 1) {
      setActiveTab(STATE_TABS[currentIndex + 1])
    } else if (distanceX < -50 && Math.abs(distanceY) < 100 && currentIndex > 0) {
      setActiveTab(STATE_TABS[currentIndex - 1])
    }
  }

  const stateInfo = stateData?.data?.[0] || {}
  const mps = useMemo(() => mpsData?.data || [], [mpsData])

  // Sort MPs based on current sort criteria
  const sortedMPs = useMemo(() => {
    const sorted = [...mps]
    const dir = sort.order === 'asc' ? 1 : -1
    const byNumber = (getValue: (mp: any) => number) =>
      sorted.sort((a, b) => {
        const av = getValue(a)
        const bv = getValue(b)
        return av > bv ? dir : av < bv ? -dir : 0
      })
    const byText = (getValue: (mp: any) => string) =>
      sorted.sort(
        (a, b) => dir * String(getValue(a) || '').localeCompare(String(getValue(b) || ''))
      )

    switch (sort.key) {
      case 'name':
        return byText(mp => mp.mpName || mp.name)
      case 'constituency':
        return byText(mp => mp.constituency)
      case 'house':
        return byText(mp => mp.house)
      case 'allocated':
        return byNumber(mp => mp.allocatedAmount || mp.totalAllocated || 0)
      case 'utilized':
        return byNumber(mp =>
          mp.utilizationDefinition === 'vendor_expenditure_legacy'
            ? mp.totalExpenditure || 0
            : mp.totalRecommendedAmount || 0
        )
      case 'utilization':
      default:
        return byNumber(mp => mp.utilizationPercentage || 0)
    }
  }, [mps, sort])

  // DataTable starts every newly clicked column at "desc"; text columns read better A→Z.
  const handleTableSort = (next: SortState) => {
    if (!next) return
    const key = next.key as SortField
    setSort({ key, order: key === sort.key ? next.order : (defaultOrder(key) as 'asc' | 'desc') })
  }

  const mpHref = mp =>
    `/mplads/mps/${encodeURIComponent(normalizeMPSlug(buildMPSlugHuman(mp, { lsTerm: filters?.lsTerm }) || String(mp.id || mp._id)))}`

  const columns: Column<any>[] = [
    {
      key: 'name',
      header: 'MP Name',
      sortable: true,
      cell: mp => (
        <Link
          to={mpHref(mp)}
          className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
        >
          {mp.mpName || mp.name}
        </Link>
      ),
    },
    {
      key: 'constituency',
      header: 'Constituency',
      sortable: true,
      cell: mp => <span className="text-muted-foreground">{mp.constituency}</span>,
    },
    {
      key: 'house',
      header: 'House',
      sortable: true,
      className: 'whitespace-nowrap',
      cell: mp => <span className="text-muted-foreground">{mp.house}</span>,
    },
    {
      key: 'allocated',
      header: 'Allocated',
      sortable: true,
      numeric: true,
      className: 'whitespace-nowrap',
      cell: mp => <Amount value={mp.allocatedAmount || mp.totalAllocated || 0} format="exact" />,
    },
    {
      key: 'utilized',
      header: 'Recommended',
      sortable: true,
      numeric: true,
      className: 'whitespace-nowrap',
      // Legacy-snapshot rows still carry the recommended total; show "Not reported" if absent.
      cell: mp => (
        <Amount
          value={Number(mp.totalRecommendedAmount) > 0 ? mp.totalRecommendedAmount : null}
          format="exact"
          fallback="Not reported"
        />
      ),
    },
    {
      key: 'utilization',
      header: 'Utilization %',
      sortable: true,
      numeric: true,
      cell: mp => (
        <span
          className={`font-semibold ${toneText[getUtilizationLevel(mp.utilizationPercentage)]}`}
        >
          {mp.utilizationPercentage?.toFixed(2) || 0}%
        </span>
      ),
    },
  ]

  if (stateLoading) {
    // The name comes from the address, so the header is drawn before the figures arrive.
    return (
      <div className="w-full min-w-0" aria-busy="true">
        <EntityHeader
          back={{ to: '/mplads/states', label: 'Back to All States' }}
          title={properStateName}
          subtitle="Detailed MPLADS performance analysis"
        />
        <LoadingState label="Loading state data..." className="min-h-[50vh]" />
      </div>
    )
  }

  const stateFound = Boolean(stateInfo.state)

  if (!stateFound) {
    return (
      <div className="w-full min-w-0">
        {stateData ? <Seo {...buildStateNotFoundSeo(properStateName)} /> : null}
        <BackLink to="/mplads/states">Back to All States</BackLink>
        <EmptyState
          className="mt-2"
          icon={<CircleAlert aria-hidden="true" />}
          title={<span className="font-display text-2xl font-semibold">State not found</span>}
          description={`We couldn't find MPLADS data for "${properStateName}".`}
          action={
            <Button asChild variant="outline">
              <Link to="/mplads/states">Browse states</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const isLegacy = stateInfo.utilizationDefinition === 'vendor_expenditure_legacy'
  const utilizationLabel = isLegacy ? 'Expenditure rate' : 'Fund utilization'
  const utilization = stateInfo.utilizationPercentage || 0
  const mpCount = stateInfo.mpCount || stateInfo.totalMPs || 0
  const completed = stateInfo.totalWorksCompleted || 0
  const recommendedWorks = stateInfo.recommendedWorksCount || 0
  const completionRate =
    recommendedWorks > 0 ? Math.min((completed / recommendedWorks) * 100, 100) : null
  const recommendedAmount =
    Number(stateInfo.totalRecommendedAmount) > 0 ? stateInfo.totalRecommendedAmount : null
  const utilizationInfo = <UtilizationInfo isLegacy={isLegacy} label={utilizationLabel} />

  return (
    <div className="w-full min-w-0">
      <Seo
        {...buildStateSeo(stateInfo, {
          slug: buildStateSlug(stateInfo.state),
          stateName: properStateName,
        })}
      />

      <EntityHeader
        back={{ to: '/mplads/states', label: 'Back to All States' }}
        title={properStateName}
        subtitle="Detailed MPLADS performance analysis"
      />

      <KeyFigures
        utilization={utilization}
        gaugeLabel={utilizationLabel}
        gaugeInfo={utilizationInfo}
        stats={[
          { label: 'Total MPs', value: formatCount(mpCount) },
          { label: 'MP fund allocated', value: <Amount value={stateInfo.totalAllocated || 0} /> },
          {
            label: 'Recommended for works',
            value: <Amount value={recommendedAmount} fallback="Not reported" />,
          },
          { label: 'Spent', value: <Amount value={stateInfo.totalExpenditure || 0} /> },
          {
            label: 'Works completed',
            value: (
              <>
                {formatCount(completed)}
                {recommendedWorks > 0 && (
                  <span className="text-sm font-normal text-muted-foreground">
                    {' '}
                    of {formatCount(recommendedWorks)}
                  </span>
                )}
              </>
            ),
          },
        ]}
      >
        <Section title="Progress at a glance">
          <div className="space-y-3">
            <ProgressRow label={utilizationLabel} value={utilization} addon={utilizationInfo} />
            {completionRate !== null && (
              <ProgressRow label="Works completed" value={completionRate} />
            )}
          </div>
        </Section>
      </KeyFigures>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList
          aria-label={`${properStateName} details`}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="mps">
            MPs
            {mps.length > 0 && (
              <span className="num text-xs text-muted-foreground">{mps.length}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Section title="MP performance profiles">
              <Suspense
                fallback={<ChartPlaceholder height={personalityPlaceholderHeight(isMobile)} />}
              >
                <MPPersonalityDistribution
                  data={mps}
                  title={`MP Performance Profiles in ${properStateName}`}
                />
              </Suspense>
            </Section>
            <Section title="Financial breakdown" className="self-start">
              <DetailRows
                rows={[
                  {
                    label: 'Total Allocation',
                    value: <Amount value={stateInfo.totalAllocated || 0} format="exact" />,
                  },
                  {
                    label: 'Amount Recommended',
                    value: (
                      <Amount value={recommendedAmount} format="exact" fallback="Not reported" />
                    ),
                  },
                  {
                    label: 'Recorded Expenditure',
                    value: <Amount value={stateInfo.totalExpenditure || 0} format="exact" />,
                  },
                  {
                    label: 'Average per MP',
                    value: (
                      <Amount
                        value={(stateInfo.totalAllocated || 0) / (stateInfo.totalMPs || 1)}
                        format="exact"
                      />
                    ),
                  },
                ]}
              />
              <div className="mt-4">
                <Button size="sm" variant="outline" onClick={() => setActiveTab('mps')}>
                  See all MPs in {properStateName}
                </Button>
              </div>
            </Section>
          </div>
        </TabsContent>

        <TabsContent value="mps">
          <Section card={false} aria-label={`MPs Performance in ${properStateName}`}>
            {mpsLoading ? (
              <LoadingState label="Loading MPs data..." />
            ) : sortedMPs.length === 0 ? (
              <EmptyState title="No MP data available for this state." />
            ) : isMobile ? (
              <>
                <FilterBar className="mb-3" aria-label="Sort MPs">
                  <FilterField label="Sort by" htmlFor="state-mps-sort" grow>
                    <NativeSelect
                      id="state-mps-sort"
                      value={sort.key}
                      onChange={e => {
                        const key = e.target.value as SortField
                        setSort({ key, order: defaultOrder(key) as 'asc' | 'desc' })
                      }}
                    >
                      {(Object.keys(SORT_LABELS) as SortField[]).map(field => (
                        <option key={field} value={field}>
                          {SORT_LABELS[field]}
                        </option>
                      ))}
                    </NativeSelect>
                  </FilterField>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={sort.order === 'desc' ? 'Sorted high to low' : 'Sorted low to high'}
                    title="Reverse order"
                    onClick={() =>
                      setSort(s => ({ ...s, order: s.order === 'desc' ? 'asc' : 'desc' }))
                    }
                  >
                    <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </FilterBar>
                <div className="grid grid-cols-1 gap-3">
                  {sortedMPs.map(mp => (
                    <MPCard key={mp.id || mp._id} mp={mp} />
                  ))}
                </div>
              </>
            ) : (
              <DataTable
                columns={columns}
                rows={sortedMPs}
                rowKey={mp => String(mp.id || mp._id)}
                sort={sort}
                onSortChange={handleTableSort}
                caption={`MPs Performance in ${properStateName}`}
              />
            )}
          </Section>
        </TabsContent>

        <TabsContent value="projects">
          <ProjectListing stateName={properStateName} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default StateDetail
