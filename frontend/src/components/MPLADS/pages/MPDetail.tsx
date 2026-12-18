import { useEffect, useState } from 'react'
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, CircleAlert, Copy } from 'lucide-react'
import { useMPDetails, useMPWorks } from '../../../hooks/useApi'
import { getPrerenderedMp } from '../../../utils/prerenderData'
import { getUtilizationLevel } from '../../../utils/utilization'
import ProjectListing from '../components/Projects/ProjectListing'
import RelatedMPs from '../components/RelatedMPs'
import InfoTooltip from '../components/Common/InfoTooltip'
import { showSuccessToast, showErrorToast } from '../../../utils/errorHandling'
import {
  getIdFromSlug,
  isBareObjectId,
  buildMPSlugHuman,
  normalizeMPSlug,
} from '../../../utils/slug'
import { mpladsAPI } from '../../../services/api'
import { useFilters } from '../../../contexts/FilterContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState, LoadingState, PageHeader, Section } from '@/components/common/page'
import { EntityHeader } from '@/components/common/page/EntityHeader'
import { Amount, Percent, UtilizationBadge, formatCount } from '@/components/common/data'
import {
  BackLink,
  DetailRows,
  KeyFigures,
  ProgressRow,
  UtilizationInfo,
  toneText,
  useTabParam,
} from '../components/Detail/DetailParts'
import ExportMPsDetailAsPdf from '../../../utils/exportMPsDetailAsPdf'
import Seo from '../../common/Seo'
import { buildMpSeo, buildMpNotFoundSeo } from '../../../utils/seoContent.js'

const MP_TABS = ['overview', 'projects', 'payments'] as const
// "financial" was the old name of the Payments tab.
const MP_TAB_ALIASES = { financial: 'payments', 'financial-details': 'payments' }

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

// Constituency names arrive in capitals ("THIRUVANANTHAPURAM").
const titleCase = (value?: string) =>
  String(value || '')
    .toLowerCase()
    .replace(/(^|[\s\-(/])([a-z])/g, (_m, sep, ch) => sep + ch.toUpperCase())

const MPDetail = () => {
  const navigate = useNavigate()
  const { filters } = useFilters()
  const { mpId } = useParams()
  const location = useLocation()
  const [activeTab, setActiveTab] = useTabParam(MP_TABS, MP_TAB_ALIASES)
  const [resolvedIdFromSlug, setResolvedIdFromSlug] = useState(null)
  const [resolvedLsTerm, setResolvedLsTerm] = useState(null)
  const [resolvingSlug, setResolvingSlug] = useState(false)
  const [ambiguousMatches, setAmbiguousMatches] = useState(null)
  const [cacheInvalidated, setCacheInvalidated] = useState(false)

  // Determine if route param contains an ID
  const idInParam = getIdFromSlug(mpId)
  const bareId = isBareObjectId(mpId) ? mpId : null
  // Prerendered page for this MP: its id (no slug lookup) and figures to show right away.
  const prerenderedMp = getPrerenderedMp(mpId)
  const effectiveId = idInParam || bareId || resolvedIdFromSlug || prerenderedMp?.id || null
  const termInSlug = Number(String(mpId || '').match(/-(\d+)(?:st|nd|rd|th)-lok-sabha$/)?.[1] || 0)
  const effectiveLsTerm = resolvedLsTerm || termInSlug || prerenderedMp?.lsTerm || null

  // Fetch MP details
  const {
    data: mpData,
    isLoading: mpLoading,
    error: mpError,
  } = useMPDetails(effectiveId, effectiveLsTerm, prerenderedMp)

  // Fetch MP works
  const { data: worksData, isLoading: worksLoading } = useMPWorks(effectiveId, {
    limit: 100,
    ...(effectiveLsTerm ? { house: 'Lok Sabha', ls_term: effectiveLsTerm } : {}),
  })

  const mp = mpData?.data?.mp || mpData?.data || {}
  const works = worksData?.data?.works || worksData?.data || []

  // Reset cache invalidation flag when navigating to different MP
  useEffect(() => {
    setCacheInvalidated(false)
  }, [mpId])

  // Handle stale cache: if we get 404 with a cached ID, invalidate cache and retry
  useEffect(() => {
    if (mpError && resolvedIdFromSlug && !cacheInvalidated && !idInParam && !bareId) {
      const is404 =
        mpError.response?.status === 404 ||
        mpError.message?.includes('404') ||
        mpError.message?.includes('not found')
      if (is404) {
        console.warn('Cached ID returned 404, invalidating cache for slug:', mpId)
        const LS_KEY = 'mplads_slug_index'
        const slug = normalizeMPSlug(String(mpId))
        try {
          const cache = JSON.parse(localStorage.getItem(LS_KEY) || '{}')
          delete cache[slug]
          localStorage.setItem(LS_KEY, JSON.stringify(cache))
        } catch {
          // Ignore localStorage errors
        }
        // Reset state to trigger re-resolution
        setResolvedIdFromSlug(null)
        setResolvedLsTerm(null)
        setCacheInvalidated(true)
      }
    }
  }, [mpError, resolvedIdFromSlug, cacheInvalidated, mpId, idInParam, bareId])

  // Calculate project statistics from MP summary data
  const projectStats = {
    completed: mp.completedWorksCount || 0,
    ongoing:
      mp.pendingWorks ??
      Math.max(0, (mp.recommendedWorksCount || 0) - (mp.completedWorksCount || 0)),
    total: mp.recommendedWorksCount || 0,
  }

  // Use backend-calculated completion rate, or calculate it correctly as fallback
  const completionRate =
    mp.completionRate ||
    ((mp.recommendedWorksCount || 0) > 0
      ? Math.min(((mp.completedWorksCount || 0) / (mp.recommendedWorksCount || 0)) * 100, 100)
      : 0)

  const inProgressPayments =
    mp.inProgressPayments !== undefined
      ? mp.inProgressPayments
      : (mp.totalExpenditure || 0) - (mp.completedWorksValue || mp.totalCompletedAmount || 0)
  const showWarning =
    (mp.totalExpenditure || 0) > 0 &&
    Math.max(inProgressPayments, 0) / (mp.totalExpenditure || 0) > 0.5
  const isLegacy = mp.utilizationDefinition === 'vendor_expenditure_legacy'
  const utilizationLabel = isLegacy ? 'Expenditure rate' : 'Fund utilization'

  // Canonicalize URL to slug when user lands on bare id (ensure hooks are before any early returns)
  useEffect(() => {
    if (!mp || mpLoading) return
    // If URL has an ID (either as bare or trailing), canonicalize to human slug without ID
    if (idInParam || bareId) {
      const human = normalizeMPSlug(buildMPSlugHuman(mp, { lsTerm: mp.lsTerm || filters?.lsTerm }))
      if (human) {
        // preserve the resolved id so data remains while URL updates
        if (!resolvedIdFromSlug) setResolvedIdFromSlug(idInParam || bareId)
        try {
          const LS_KEY = 'mplads_slug_index'
          const CACHE_VERSION_KEY = 'mplads_slug_cache_version'
          const CURRENT_CACHE_VERSION = '3' // Increment when cache value structure changes

          // Check cache version and clear if outdated
          const cachedVersion = localStorage.getItem(CACHE_VERSION_KEY)
          if (cachedVersion !== CURRENT_CACHE_VERSION) {
            localStorage.removeItem(LS_KEY)
            localStorage.setItem(CACHE_VERSION_KEY, CURRENT_CACHE_VERSION)
          }

          const map = JSON.parse(localStorage.getItem(LS_KEY) || '{}')
          map[human] = { id: idInParam || bareId, lsTerm: mp.lsTerm || null }
          localStorage.setItem(LS_KEY, JSON.stringify(map))
        } catch {
          /* ignore */
        }
        // Keep ?tab= (and any other query) when swapping the id for the readable slug.
        navigate(`/mplads/mps/${human}`.replace(/-+/g, '-') + location.search, { replace: true })
      }
    }
  }, [
    mpId,
    mp,
    mpLoading,
    navigate,
    idInParam,
    bareId,
    resolvedIdFromSlug,
    filters?.lsTerm,
    location.search,
  ])

  // Resolve slug -> id when URL has no id
  useEffect(() => {
    if (effectiveId) return // already have id
    if (!mpId || idInParam || bareId) return // param has an id or is empty
    const slug = normalizeMPSlug(String(mpId))

    const LS_KEY = 'mplads_slug_index'
    const CACHE_VERSION_KEY = 'mplads_slug_cache_version'
    const CURRENT_CACHE_VERSION = '3' // Increment when cache value structure changes

    const readIndex = () => {
      try {
        // Check cache version and clear if outdated
        const cachedVersion = localStorage.getItem(CACHE_VERSION_KEY)
        if (cachedVersion !== CURRENT_CACHE_VERSION) {
          localStorage.removeItem(LS_KEY)
          localStorage.setItem(CACHE_VERSION_KEY, CURRENT_CACHE_VERSION)
          return {}
        }
        return JSON.parse(localStorage.getItem(LS_KEY) || '{}')
      } catch {
        return {}
      }
    }
    const writeIndex = map => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(map))
      } catch {
        /* ignore */
      }
    }

    const fromCache = readIndex()
    if (fromCache[slug]) {
      const cached = fromCache[slug]
      setResolvedIdFromSlug(typeof cached === 'string' ? cached : cached.id)
      setResolvedLsTerm(typeof cached === 'object' ? cached.lsTerm || null : null)
      return
    }

    let cancelled = false
    const resolve = async () => {
      setResolvingSlug(true)
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await mpladsAPI.resolveMPSlug(slug)
          if (cancelled) return
          const id = response?.data?.id
          if (id) {
            setResolvedIdFromSlug(id)
            setResolvedLsTerm(response?.data?.lsTerm || null)
            const idx = readIndex()
            idx[slug] = { id, lsTerm: response?.data?.lsTerm || null }
            writeIndex(idx)
          }
          break
        } catch (error) {
          if (cancelled) return
          const status = error?.response?.status
          if (status === 404 && attempt < 2) {
            await new Promise(resolveRetry => setTimeout(resolveRetry, 500 * (attempt + 1)))
            continue
          }
          const matches = error?.response?.data?.data?.matches
          if (Array.isArray(matches) && matches.length > 1) {
            setAmbiguousMatches(matches)
          }
          break
        }
      }
      setResolvingSlug(false)
    }
    resolve()
    return () => {
      cancelled = true
    }
  }, [effectiveId, mpId, idInParam, bareId, filters?.house, filters?.lsTerm])

  if (ambiguousMatches && ambiguousMatches.length > 1 && !effectiveId) {
    return (
      <div className="w-full min-w-0">
        <BackLink to="/mplads/mps">Back to All MPs</BackLink>
        <PageHeader
          title="Multiple matches found"
          description="Please choose the correct member:"
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ambiguousMatches.map(m => {
            const slug = normalizeMPSlug(
              m.canonicalSlug || buildMPSlugHuman(m, { lsTerm: m.lsTerm })
            )
            const id = m._id || m.id
            return (
              <li key={id}>
                <Link
                  to={`/mplads/mps/${encodeURIComponent(slug)}`}
                  className="block h-full rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
                >
                  <h2 className="mb-2 font-sans text-base font-semibold">{m.mpName || m.name}</h2>
                  <DetailRows
                    rows={[
                      { label: 'House', value: m.house || '—' },
                      { label: 'Constituency', value: m.constituency || '—' },
                      { label: 'State', value: m.state || '—' },
                    ]}
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  if (mpLoading || (!effectiveId && resolvingSlug)) {
    return (
      <div className="w-full min-w-0" aria-busy="true">
        <Skeleton className="mb-4 h-4 w-32" />
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64 max-w-full" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="h-10 w-72 max-w-full" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="mt-6 h-10 w-72 max-w-full" />
        <LoadingState label="Loading MP details…" />
      </div>
    )
  }

  if (mpError || !mp || typeof mp !== 'object' || (!mp.mpName && !mp.name)) {
    return (
      <div className="w-full min-w-0">
        <Seo {...buildMpNotFoundSeo(mpId)} />
        <BackLink to="/mplads/mps">Back to All MPs</BackLink>
        <EmptyState
          className="mt-2"
          icon={<CircleAlert aria-hidden="true" />}
          title={<span className="font-display text-2xl font-semibold">MP Not Found</span>}
          description="The MP you're looking for could not be found or may have been removed."
          action={
            <Button asChild variant="outline">
              <Link to="/mplads/mps">Browse MPs</Link>
            </Button>
          }
        />
      </div>
    )
  }

  // Canonical URL always uses the human slug for the MP's own house/term, even when the
  // page was reached through a bare id or an id-suffixed slug.
  const canonicalSlug = normalizeMPSlug(
    buildMPSlugHuman(mp, { lsTerm: mp.lsTerm || effectiveLsTerm || undefined })
  )

  const name = mp.name || mp.mpName
  const allocated = mp.allocatedAmount || mp.totalAllocated || 0
  const spent = mp.totalExpenditure || 0
  const utilization = mp.utilizationPercentage || 0
  const expenditureRate = isLegacy
    ? mp.expenditurePercentage || utilization
    : mp.expenditurePercentage || 0
  const recommended = Number(mp.totalRecommendedAmount) || 0
  const remaining = allocated - spent
  const isLokSabha = /lok/i.test(String(mp.house || ''))
  const lsTerm = mp.lsTerm || effectiveLsTerm
  const houseLabel = isLokSabha && lsTerm ? `${ordinal(Number(lsTerm))} Lok Sabha` : mp.house

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + location.pathname)
      showSuccessToast('Link copied')
    } catch {
      showErrorToast('Unable to copy link')
    }
  }

  const utilizationInfo = <UtilizationInfo isLegacy={isLegacy} label={utilizationLabel} />
  const paidOnCompleted = mp.completedWorksValue || mp.totalCompletedAmount

  return (
    <div className="w-full min-w-0">
      <Seo {...buildMpSeo(mp, { slug: canonicalSlug })} />

      <EntityHeader
        back={{ to: '/mplads/mps', label: 'Back to All MPs' }}
        title={name}
        subtitle={[titleCase(mp.constituency), mp.state].filter(Boolean).join(' · ')}
        badges={houseLabel ? <Badge variant="primary">{houseLabel}</Badge> : null}
        actions={
          <>
            <Button variant="outline" className="gap-2" onClick={copyLink} title="Copy link">
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy Link
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link to="/mplads/compare" title="Compare MPs">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Compare
              </Link>
            </Button>
            <ExportMPsDetailAsPdf mpData={mp} />
          </>
        }
      />

      <KeyFigures
        utilization={utilization}
        gaugeLabel={utilizationLabel}
        gaugeInfo={utilizationInfo}
        stats={[
          {
            label: 'MP fund allocated',
            value: <Amount value={allocated} />,
            hint: 'Budget assigned to MP',
          },
          {
            label: 'Recommended for works',
            value: <Amount value={recommended > 0 ? recommended : null} fallback="Not reported" />,
            hint: isLegacy
              ? 'Recommendation metrics refreshing'
              : `${utilization.toFixed(1)}% of MP fund`,
          },
          {
            label: 'Spent',
            value: <Amount value={spent} />,
            hint: `${expenditureRate.toFixed(1)}% recorded expenditure rate`,
          },
          {
            label: 'Works completed',
            value: (
              <>
                {formatCount(projectStats.completed)}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  of {formatCount(projectStats.total)}
                </span>
              </>
            ),
            hint: `${completionRate.toFixed(1)}% completion rate`,
          },
        ]}
      >
        <Section title="Progress at a glance">
          <div className="space-y-3">
            <ProgressRow label={utilizationLabel} value={utilization} addon={utilizationInfo} />
            {!isLegacy && <ProgressRow label="Expenditure rate (spent)" value={expenditureRate} />}
            <ProgressRow label="Works completed" value={completionRate} />
          </div>
        </Section>
      </KeyFigures>

      {showWarning && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-level-medium/30 bg-level-medium-bg px-4 py-3 text-sm">
          <CircleAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-level-medium-fg"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1">
            <Amount value={inProgressPayments} className="font-semibold" /> paid on works not yet
            marked complete
          </p>
          <InfoTooltip
            label="About payments on works not yet complete"
            content="This indicates funds have been disbursed but corresponding completed works haven't been fully recorded. This may represent works in progress or reporting gaps."
          />
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList aria-label="MP details">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-2">
            <Section title="How much has this MP spent">
              <DetailRows
                rows={[
                  { label: 'Allocated amount', value: <Amount value={allocated} format="exact" /> },
                  {
                    label: 'Recommended amount',
                    value: (
                      <Amount
                        value={recommended > 0 ? recommended : null}
                        format="exact"
                        fallback="Not reported"
                      />
                    ),
                  },
                  { label: 'Recorded expenditure', value: <Amount value={spent} format="exact" /> },
                  {
                    label: 'Remaining balance',
                    value: <Amount value={remaining} format="exact" />,
                  },
                  {
                    label: (
                      <>
                        {utilizationLabel}
                        {utilizationInfo}
                      </>
                    ),
                    value: <LevelValue value={utilization} />,
                    strong: true,
                  },
                ]}
              />
            </Section>
            <Section title="Works">
              <DetailRows
                rows={[
                  { label: 'Total projects (recommended)', value: formatCount(projectStats.total) },
                  { label: 'Completed', value: formatCount(projectStats.completed) },
                  { label: 'In progress', value: formatCount(projectStats.ongoing) },
                  {
                    label: 'Completion rate',
                    value: <LevelValue value={completionRate} />,
                    strong: true,
                  },
                ]}
              />
              <div className="mt-4">
                <Button size="sm" variant="outline" onClick={() => setActiveTab('projects')}>
                  See all projects
                </Button>
              </div>
            </Section>
          </div>
        </TabsContent>

        <TabsContent value="projects">
          <Section card={false} aria-label={`Projects by ${name}`}>
            {worksLoading ? (
              <LoadingState label="Loading projects data..." />
            ) : works.length > 0 ? (
              <ProjectListing
                mpId={effectiveId}
                mpName={name}
                showFiltersDefault={true}
                mpSummary={{
                  completedWorksCount: mp.completedWorksCount,
                  recommendedWorksCount: mp.recommendedWorksCount,
                  completedWorksValue: paidOnCompleted,
                  totalRecommendedAmount: mp.totalRecommendedAmount,
                  totalExpenditure: mp.totalExpenditure,
                }}
              />
            ) : (
              <EmptyState title="No project data available for this MP." />
            )}
          </Section>
        </TabsContent>

        <TabsContent value="payments">
          <div className="grid gap-4 md:grid-cols-2">
            <Section title="Fund allocation">
              <DetailRows
                rows={[
                  {
                    label: 'Initial allocation',
                    value: <Amount value={allocated} format="exact" />,
                  },
                  { label: 'Total expenditure', value: <Amount value={spent} format="exact" /> },
                  {
                    label: 'Remaining balance',
                    value: <Amount value={remaining} format="exact" />,
                    strong: true,
                  },
                ]}
              />
            </Section>
            <Section title="Payments made">
              <DetailRows
                rows={[
                  {
                    label: 'Recorded expenditure rate',
                    value: <Percent value={expenditureRate} />,
                  },
                  ...(paidOnCompleted
                    ? [
                        {
                          label: 'Paid on completed works',
                          value: <Amount value={paidOnCompleted} format="exact" />,
                        },
                      ]
                    : []),
                  {
                    label: 'Paid on works not yet marked complete',
                    value: <Amount value={Math.max(inProgressPayments, 0)} format="exact" />,
                  },
                  {
                    label: 'Average per project',
                    value: (
                      <Amount
                        value={projectStats.total > 0 ? spent / projectStats.total : 0}
                        format="exact"
                      />
                    ),
                  },
                  {
                    label: (
                      <>
                        {utilizationLabel}
                        {utilizationInfo}
                      </>
                    ),
                    value: <Percent value={utilization} digits={2} />,
                  },
                  { label: 'Works completed', value: formatCount(projectStats.completed) },
                ]}
              />
            </Section>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            To see each payment for a work, open{' '}
            <button
              type="button"
              className="rounded font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => setActiveTab('projects')}
            >
              Projects
            </button>{' '}
            and choose <span className="font-medium text-foreground">Payments</span> on that work.
          </p>
        </TabsContent>
      </Tabs>

      {mp.state && (
        <RelatedMPs
          mpId={String(mp.id || mp._id || effectiveId || '')}
          state={mp.state}
          house={String(mp.house || '')}
          lsTerm={isLokSabha ? Number(lsTerm) || null : null}
        />
      )}
    </div>
  )
}

// Percentage coloured by the shared utilization levels, with the level name for
// people who can't tell the colours apart.
const LevelValue = ({ value }: { value: number }) => (
  <span className="inline-flex items-center gap-2">
    <UtilizationBadge value={value} className="hidden sm:inline-flex" />
    <span className={toneText[getUtilizationLevel(value)]}>{value.toFixed(1)}%</span>
  </span>
)

export default MPDetail
