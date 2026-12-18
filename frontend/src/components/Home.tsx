import { Link } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import {
  IndianRupee,
  Landmark,
  Map,
  FileStack,
  BarChart3,
  Construction,
  Search,
  TrendingUp,
  Users,
  ArrowRight,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import MailingListForm from './MPLADS/components/Common/MailingListForm'
import SiteFooter from './common/SiteFooter'
import SiteHeader from './common/SiteHeader'
import Seo from './common/Seo'
import BrowseByState from './common/BrowseByState'
import { buildStaticPageSeo } from '../utils/sitePages.js'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { formatCount } from '@/components/common/data'
import { useQuery } from '@tanstack/react-query'
import { summaryAPI } from '../services/api'
import { CACHE_TIMES } from '../utils/constants/api'

const PLACEHOLDER = '—'
// Counts in Indian grouping ("1,46,777"); placeholder until the data arrives.
const count = (n: unknown) =>
  n != null && Number.isFinite(Number(n)) ? formatCount(Number(n), PLACEHOLDER) : PLACEHOLDER

// Live platform totals (both houses, all terms) so the hero numbers always
// match the dashboard. Home sits outside FilterProvider, so it can't use
// useOverview(); it calls the same endpoint without filters.
const useHomeStats = () => {
  const { data } = useQuery({
    queryKey: ['summary', 'overview', 'home-all'],
    queryFn: () => summaryAPI.getOverview({}),
    staleTime: CACHE_TIMES.SUMMARY,
    select: (res: any) => res?.data ?? null,
  })
  return {
    // Crore, whole number: 117754454682 -> "₹11,775"
    funds:
      data?.totalAllocated != null
        ? `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
            Number(data.totalAllocated) / 1e7
          )}`
        : PLACEHOLDER,
    mps: count(data?.totalMPs),
    projects: count(data?.totalWorksRecommended),
  }
}

// ---------------------------------------------------------------------------
// Shared class strings. Breakpoints match the original stylesheet exactly
// (max-width 480 / 768 / 1024), hence the min-[481px] / min-[769px] variants.
// ---------------------------------------------------------------------------

// Fades/slides in when scrolled into view (the effect below sets data-visible).
const REVEAL =
  'translate-y-8 opacity-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] data-[visible]:translate-y-0 data-[visible]:opacity-100 motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none [&:nth-child(2)]:delay-[80ms] [&:nth-child(3)]:delay-[160ms] [&:nth-child(4)]:delay-[240ms]'

const SECTION_HEADER = 'mb-12 flex flex-col items-center text-center min-[769px]:mb-16'
const SECTION_LABEL =
  'mb-5 inline-flex items-center gap-2 border border-amber-500 px-3.5 py-1 text-[0.6875rem] font-semibold leading-normal uppercase tracking-[0.15em] text-amber-700'
const SECTION_TITLE =
  'mb-4 font-display text-[clamp(2.25rem,4.5vw,3.5rem)] font-semibold leading-[1.1] text-foreground'
const SECTION_SUBTITLE =
  'mx-auto max-w-[520px] text-[1.0625rem] leading-[1.6] text-muted-foreground'
const SECTION_PAD = 'px-5 py-20 min-[769px]:px-8 min-[769px]:py-28'
// Short amber rule centred on the top edge of a section.
const TOP_RULE =
  "relative before:absolute before:left-1/2 before:top-0 before:h-[3px] before:w-[60px] before:-translate-x-1/2 before:bg-amber-500 before:content-['']"

const PRIMARY_DARK = 'hover:bg-[hsl(221.2_83.2%_43.3%)]'
const OUTLINE_ICON =
  'flex shrink-0 items-center justify-center border text-primary transition-colors'

const STATS_ICONS = { funds: IndianRupee, mps: Landmark, states: Map, projects: FileStack }

function Home() {
  const rootRef = useRef<HTMLDivElement>(null)
  const orb1Ref = useRef<HTMLDivElement>(null)
  const orb2Ref = useRef<HTMLDivElement>(null)
  const stats = useHomeStats()

  useEffect(() => {
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            ;(entry.target as HTMLElement).dataset.visible = ''
            io.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.2 }
    )

    const revealEls = Array.from(rootRef.current?.querySelectorAll('[data-reveal]') ?? [])
    revealEls.forEach(el => io.observe(el))

    return () => io.disconnect()
  }, [])

  // Slow drift of the two blurred colour orbs behind the hero.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const frames = [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: 'translate(30px, -40px) scale(1.05)', offset: 0.33 },
      { transform: 'translate(-20px, 30px) scale(0.95)', offset: 0.66 },
      { transform: 'translate(0, 0) scale(1)' },
    ]
    const opts = { duration: 25000, iterations: Infinity, easing: 'ease-in-out' }
    const anims = [
      orb1Ref.current?.animate?.(frames, opts),
      orb2Ref.current?.animate?.(frames, { ...opts, direction: 'reverse' as const }),
    ]
    return () => anims.forEach(a => a?.cancel())
  }, [])

  const statItems = [
    {
      key: 'funds',
      value: stats.funds,
      suffix: stats.funds !== PLACEHOLDER,
      label: 'Funds Tracked',
    },
    { key: 'mps', value: stats.mps, label: 'MPs Monitored' },
    { key: 'states', value: '36', label: 'States & UTs' },
    { key: 'projects', value: stats.projects, label: 'Projects Tracked' },
  ] as const

  return (
    <div
      ref={rootRef}
      className="relative overflow-x-hidden bg-background font-sans text-foreground antialiased"
    >
      <Seo {...buildStaticPageSeo('/')} />
      <SiteHeader variant="overlay" />

      {/* Hero Section */}
      <section
        className="relative flex items-center overflow-hidden bg-gradient-to-b from-background to-slate-50 px-4 pb-10 pt-20 min-[481px]:px-5 min-[481px]:pb-12 min-[481px]:pt-24 min-[769px]:min-h-screen min-[769px]:px-8 min-[769px]:pb-24 min-[769px]:pt-28"
        role="banner"
        aria-label="MPLADS overview"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            ref={orb1Ref}
            className="absolute -right-[150px] -top-[250px] h-[700px] w-[700px] rounded-full bg-[radial-gradient(circle,hsl(221.2_83.2%_63.3%)_0%,transparent_70%)] opacity-35 blur-[120px]"
          />
          <div
            ref={orb2Ref}
            className="absolute -bottom-[150px] -left-[100px] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle,hsl(38_92%_50%)_0%,transparent_70%)] opacity-20 blur-[120px]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,hsla(221.2,83.2%,53.3%,0.03)_1px,transparent_1px),linear-gradient(to_bottom,hsla(221.2,83.2%,53.3%,0.03)_1px,transparent_1px)] bg-[length:80px_80px]" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1200px]">
          <div className="mb-12 max-w-[700px] min-[769px]:mb-20">
            <div className="mb-8 inline-flex items-center gap-2 border-b border-amber-500 py-1 text-[0.6875rem] font-semibold uppercase leading-normal tracking-[0.15em] text-amber-700 min-[481px]:text-[0.75rem]">
              <Sparkles size={14} aria-hidden="true" />
              <span>Government Transparency Platform</span>
            </div>

            <h1 className="mb-8 font-display text-foreground text-[clamp(2.5rem,14vw,3.5rem)] font-semibold leading-[0.92] min-[481px]:text-[clamp(3rem,12vw,5rem)] min-[769px]:text-[clamp(4rem,9vw,7.5rem)]">
              <span className="block">Empowered</span>
              <span className="block bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(221.2_83.2%_63.3%)_100%)] bg-clip-text italic text-transparent">
                Indian
              </span>
            </h1>

            <p className="mb-4 font-display text-[1.125rem] font-normal italic leading-[1.4] text-muted-foreground min-[481px]:text-[clamp(1.375rem,2.5vw,1.75rem)]">
              Making government data accessible, understandable, and actionable for every citizen
            </p>

            <p className="mb-10 max-w-[500px] text-[0.9375rem] leading-[1.7] text-muted-foreground min-[481px]:text-[1rem]">
              Track fund utilization, monitor project progress, and hold our representatives
              accountable. Democracy works best when citizens are informed.
            </p>

            <div className="flex flex-col items-center gap-4 min-[481px]:flex-row min-[481px]:flex-wrap">
              <Button
                asChild
                className={cn(
                  'h-10 w-full gap-2.5 rounded-none px-7 py-0 text-[0.9375rem] leading-5 font-semibold tracking-[0.02em] text-white no-underline transition-all duration-[250ms] hover:-translate-y-0.5 hover:text-white hover:shadow-[0_8px_24px_hsla(221.2,83.2%,53.3%,0.3)] min-[481px]:w-auto [&:hover_svg]:translate-x-1 [&_svg]:size-[18px] [&_svg]:transition-transform',
                  PRIMARY_DARK
                )}
              >
                <Link to="/mplads">
                  <span>Explore MPLADS Data</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-10 rounded-none bg-transparent px-7 py-0 text-[0.9375rem] leading-5 font-medium tracking-[0.02em] text-foreground no-underline transition-all duration-[250ms] hover:border-primary hover:bg-[hsl(221.2_83.2%_96%)] hover:text-primary"
              >
                <Link to="/about-us">Learn More</Link>
              </Button>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-px border bg-border min-[1025px]:grid-cols-4">
            {statItems.map(item => {
              const Icon = STATS_ICONS[item.key]
              return (
                <div
                  key={item.key}
                  className="group relative overflow-hidden bg-background px-4 py-5 transition-colors duration-[250ms] hover:bg-[hsl(221.2_83.2%_96%)] min-[481px]:px-5 min-[481px]:py-6 min-[769px]:px-6 min-[769px]:py-8"
                >
                  <div
                    className={cn(
                      OUTLINE_ICON,
                      'mb-4 h-9 w-9 group-hover:border-primary min-[481px]:mb-5 min-[481px]:h-10 min-[481px]:w-10'
                    )}
                  >
                    <Icon size={24} aria-hidden="true" />
                  </div>
                  <div className="mb-2 font-display text-2xl font-semibold leading-none min-[481px]:text-[1.75rem] min-[769px]:text-[2.5rem]">
                    <span className="num inline-block min-w-[4ch]">{item.value}</span>
                    {'suffix' in item && item.suffix && (
                      <span className="text-lg font-medium text-muted-foreground">Cr</span>
                    )}
                  </div>
                  <div className="text-[0.6875rem] font-medium uppercase leading-normal tracking-[0.08em] text-muted-foreground min-[481px]:text-[0.75rem]">
                    {item.label}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Dashboards Section */}
      <section className={cn('bg-background', SECTION_PAD, TOP_RULE)}>
        <div className="mx-auto max-w-[1000px]">
          <div data-reveal className={cn(SECTION_HEADER, REVEAL)}>
            <span className={SECTION_LABEL}>Platforms</span>
            <h2 className={SECTION_TITLE}>Available Dashboards</h2>
            <p className={SECTION_SUBTITLE}>
              Explore our comprehensive platforms for government transparency
            </p>
          </div>

          <div className="grid items-start gap-8 min-[769px]:grid-cols-2">
            <div
              data-reveal
              className={cn(
                REVEAL,
                'relative overflow-hidden border bg-background p-7 hover:border-primary hover:shadow-xl min-[481px]:p-10'
              )}
            >
              <div className="mb-7 flex items-start justify-between">
                <div className={cn(OUTLINE_ICON, 'h-14 w-14')}>
                  <BarChart3 size={24} aria-hidden="true" />
                </div>
                <span className="border border-green-600/20 bg-green-600/[0.08] px-3 py-1 text-[0.625rem] font-bold uppercase tracking-[0.1em] text-green-700">
                  Live
                </span>
              </div>
              <h3 className="mb-3 font-display text-[1.625rem] font-semibold text-foreground">
                MPLADS Dashboard
              </h3>
              <p className="mb-6 text-[0.9375rem] leading-[1.65] text-muted-foreground">
                Track MP fund utilization, project progress, and expenditure patterns across all 543
                constituencies.
              </p>
              <ul className="mb-8 flex list-none flex-col gap-2 p-0 text-sm text-foreground [&_li]:flex [&_li]:items-center [&_li]:gap-2.5 [&_svg]:shrink-0 [&_svg]:text-amber-500">
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> Real-time fund tracking
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> Project status monitoring
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> MP performance analytics
                </li>
              </ul>
              <Button
                asChild
                className={cn(
                  'h-10 w-full gap-2 rounded-none px-6 py-0 font-semibold tracking-[0.03em] text-white no-underline transition-all duration-[250ms] hover:text-white hover:shadow-[0_4px_16px_hsla(221.2,83.2%,53.3%,0.25)] [&:hover_svg]:translate-x-1 [&_svg]:transition-transform',
                  PRIMARY_DARK
                )}
              >
                <Link to="/mplads">
                  <span>View Dashboard</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div
              data-reveal
              className={cn(
                REVEAL,
                'relative overflow-hidden border bg-background p-7 hover:shadow-lg data-[visible]:opacity-75 data-[visible]:hover:opacity-100 min-[481px]:p-10'
              )}
            >
              <div className="mb-7 flex items-start justify-between">
                <div className={cn(OUTLINE_ICON, 'h-14 w-14 text-muted-foreground')}>
                  <Construction size={24} aria-hidden="true" />
                </div>
                <span className="border border-amber-500/20 bg-amber-500/[0.08] px-3 py-1 text-[0.625rem] font-bold uppercase tracking-[0.1em] text-amber-700">
                  Coming Soon
                </span>
              </div>
              <h3 className="mb-3 font-display text-[1.625rem] font-semibold text-foreground">
                MLALADS Dashboard
              </h3>
              <p className="mb-6 text-[0.9375rem] leading-[1.65] text-muted-foreground">
                MLA Local Area Development fund tracking — bringing state-level transparency to
                every citizen.
              </p>
              <ul className="mb-8 flex list-none flex-col gap-2 p-0 text-sm text-muted-foreground [&_li]:flex [&_li]:items-center [&_li]:gap-2.5 [&_svg]:shrink-0">
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> State-wise fund allocation
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> MLA performance metrics
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" /> Local project insights
                </li>
              </ul>
              <div className="flex items-center gap-3 bg-slate-50 px-6 py-3.5 text-[0.8125rem] font-medium tracking-[0.03em] text-muted-foreground">
                <div className="relative h-[3px] w-10 overflow-hidden bg-border" aria-hidden="true">
                  <span className="absolute inset-y-0 left-0 w-3/5 animate-pulse bg-gradient-to-r from-amber-500 to-primary [animation-duration:2.5s]" />
                </div>
                <span>In Development</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Browse by state: plain links to every state page and the MPLADS guides */}
      <section className={cn('bg-background', SECTION_PAD, TOP_RULE)}>
        <div className="mx-auto max-w-[1000px]">
          <BrowseByState title="See MPLADS spending in your state" />
        </div>
      </section>

      {/* Features Section */}
      <section className={cn('relative bg-slate-50', SECTION_PAD)}>
        <div className="mx-auto max-w-[1000px]">
          <div data-reveal className={cn(SECTION_HEADER, REVEAL)}>
            <span className={SECTION_LABEL}>Capabilities</span>
            <h2 className={SECTION_TITLE}>Powerful Features</h2>
            <p className={SECTION_SUBTITLE}>
              Everything you need to understand and track government fund utilization
            </p>
          </div>

          <div className="flex flex-col border-t">
            {[
              {
                n: '01',
                Icon: BarChart3,
                title: 'Real-time Analytics',
                text: 'Track fund utilization, project status, and expenditure patterns with interactive charts and visualizations.',
              },
              {
                n: '02',
                Icon: Search,
                title: 'Advanced Search',
                text: 'Find specific MPs, constituencies, or projects with powerful search and filtering capabilities.',
              },
              {
                n: '03',
                Icon: TrendingUp,
                title: 'Performance Insights',
                text: 'Understand spending patterns, project completion rates, and fund utilization efficiency.',
              },
            ].map(({ n, Icon, title, text }) => (
              <div
                key={n}
                data-reveal
                className={cn(
                  REVEAL,
                  'group grid grid-cols-1 items-center gap-4 border-b py-6 text-center min-[769px]:grid-cols-[80px_1fr_60px] min-[769px]:gap-8 min-[769px]:py-8 min-[769px]:text-left min-[769px]:hover:pl-4'
                )}
              >
                <div
                  className={cn(
                    OUTLINE_ICON,
                    'mx-auto h-14 w-14 group-hover:border-primary min-[769px]:mx-0'
                  )}
                >
                  <Icon size={24} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="mb-1.5 font-display text-[1.375rem] font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="m-0 text-[0.9375rem] leading-relaxed text-muted-foreground">
                    {text}
                  </p>
                </div>
                <div
                  className="num hidden text-right text-sm font-semibold text-border opacity-70 transition-all group-hover:text-amber-500 group-hover:opacity-100 min-[769px]:block"
                  aria-hidden="true"
                >
                  {n}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section
        className={cn(
          'relative overflow-hidden bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(221.2_83.2%_43.3%)_100%)]',
          SECTION_PAD
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,hsla(0,0%,100%,0.06)_0%,transparent_50%),radial-gradient(circle_at_80%_50%,hsla(38,92%,50%,0.08)_0%,transparent_50%)]"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-[1000px]">
          <div data-reveal className={cn(REVEAL, 'mb-20 text-center')}>
            <span className={cn(SECTION_LABEL, 'border-slate-50/30 text-slate-50')}>
              Our Purpose
            </span>
            <h2 className="mb-6 font-display text-[clamp(2.25rem,4.5vw,3.25rem)] font-semibold italic leading-[1.15] text-white">
              Empowering Citizens Through
              <span className="italic text-amber-500"> Transparency</span>
            </h2>
            <p className="mx-auto max-w-[580px] text-[1.0625rem] font-light leading-[1.7] text-white/70">
              We believe in the power of informed citizens to drive positive change. Our platform
              makes government data accessible, understandable, and actionable for every Indian.
            </p>
          </div>

          <div className="grid gap-px border border-white/10 bg-white/10 min-[769px]:grid-cols-3">
            {[
              {
                Icon: Search,
                title: 'Transparency',
                text: 'Making government spending visible and trackable for every citizen',
              },
              {
                Icon: BarChart3,
                title: 'Accountability',
                text: 'Holding representatives accountable for public fund utilization',
              },
              {
                Icon: Users,
                title: 'Accessibility',
                text: 'Democratizing access to government data for informed decision-making',
              },
            ].map(({ Icon, title, text }) => (
              <div
                key={title}
                data-reveal
                className={cn(
                  REVEAL,
                  'group bg-[hsla(221.2,83.2%,45%,0.6)] px-6 py-8 text-center backdrop-blur-[10px] hover:bg-[hsla(221.2,83.2%,40%,0.7)] min-[481px]:px-8 min-[481px]:py-10'
                )}
              >
                <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center border border-white/20 text-white/70 transition-colors group-hover:border-amber-500 group-hover:text-amber-500">
                  <Icon size={24} aria-hidden="true" />
                </div>
                <h3 className="mb-3 font-display text-xl font-semibold leading-tight text-white">
                  {title}
                </h3>
                <p className="m-0 text-sm font-light leading-relaxed text-white/60">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter Section */}
      <section
        className={cn('bg-slate-50 px-5 py-20 min-[769px]:px-8 min-[769px]:py-24', TOP_RULE)}
      >
        <div className="mx-auto max-w-[560px]">
          <div
            data-reveal
            className={cn(REVEAL, 'border bg-background px-6 py-8 text-center min-[769px]:p-12')}
          >
            <span className={SECTION_LABEL}>Stay Connected</span>
            <h2 className="my-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold italic text-foreground">
              Get Updates
            </h2>
            <p className="mb-8 text-[0.9375rem] leading-[1.6] text-muted-foreground">
              Subscribe to receive the latest insights on government transparency, new features, and
              important data releases.
            </p>
            <div className="mx-auto max-w-[400px]">
              <MailingListForm />
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}

export default Home
