import { Link, useLocation } from 'react-router-dom'
import {
  House,
  Map as MapIcon,
  ChartColumn,
  MessageCircle,
  Menu,
  X,
  MapPin,
  Users,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react'
import { useState, useEffect, useRef, useId, useCallback, type ReactNode } from 'react'
import { useFilters } from '../../../../contexts/FilterContext'
import { mpladsAPI } from '../../../../services/api/mplads'
import { formatTermOrdinal, normalizeTerms } from '../../../../utils/lsTerm'
import { NativeSelect } from '@/components/ui/native-select'

type NavItem = {
  title: string
  path: string
  icon: ReactNode
  category: 'primary' | 'secondary' | 'utility'
}

const NAV_ITEMS: NavItem[] = [
  { title: 'Overview', path: '/mplads', icon: <House />, category: 'primary' },
  { title: 'Find Projects', path: '/mplads/track-area', icon: <MapIcon />, category: 'primary' },
  { title: 'Browse States', path: '/mplads/states', icon: <MapPin />, category: 'secondary' },
  { title: 'Browse MPs', path: '/mplads/mps', icon: <Users />, category: 'secondary' },
  { title: 'Compare', path: '/mplads/compare', icon: <ChartColumn />, category: 'secondary' },
  { title: 'Feedback', path: '/mplads/report', icon: <MessageCircle />, category: 'utility' },
]

const DRAWER_GROUPS: { label: string; category: NavItem['category'] }[] = [
  { label: 'Quick access', category: 'primary' },
  { label: 'Explore', category: 'secondary' },
  { label: 'Help', category: 'utility' },
]

const HOUSES = ['Lok Sabha', 'Rajya Sabha', 'Both Houses']

// Mirrors the Tailwind lg breakpoint used below (desktop bar from 1024px).
const DESKTOP_MQ = '(min-width: 1024px)'

const BRAND = 'flex shrink-0 flex-col leading-[1.15] no-underline'
const BRAND_TITLE =
  'whitespace-nowrap bg-[linear-gradient(135deg,#2563eb_0%,#f59e0b_100%)] bg-clip-text text-xl font-extrabold tracking-[-0.01em] text-transparent'
const BRAND_SUB =
  'mt-0.5 whitespace-nowrap text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-[#2563eb]'
const TOGGLE =
  'inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border bg-background p-0 text-foreground transition-colors hover:bg-muted [&_svg]:h-5 [&_svg]:w-5'
const CRUMB_LINK =
  'rounded-[4px] text-muted-foreground no-underline hover:text-foreground hover:underline hover:underline-offset-4'

const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

const getBreadcrumbLabel = (pathname: string): string => {
  if (pathname.startsWith('/mplads/mps/')) return 'MP'
  if (pathname.startsWith('/mplads/states/')) return 'State'
  if (pathname.startsWith('/mplads/search')) return 'Search'
  if (pathname.startsWith('/mplads/guides/')) return 'Guide'
  const item = NAV_ITEMS.find(i => i.path === pathname.replace(/\/+$/, ''))
  return item?.title || 'Page'
}

const NavigationSimple = () => {
  const { pathname } = useLocation()
  const { filters, updateFilter } = useFilters()
  const [isOpen, setIsOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [availableTerms, setAvailableTerms] = useState<number[]>([18, 17])
  const [loadingTerms, setLoadingTerms] = useState(false)

  const toggleRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const drawerCloseRef = useRef<HTMLButtonElement>(null)
  const filtersBtnRef = useRef<HTMLButtonElement>(null)
  const filtersRef = useRef<HTMLDivElement>(null)
  const wasOpenRef = useRef(false)

  const uid = useId()
  const drawerId = `${uid}-drawer`
  const filtersPanelId = `${uid}-filters`

  const house: string = filters.house
  const lsTerm = Number(filters.lsTerm) || 18
  const termDisabled = loadingTerms || house !== 'Lok Sabha'

  const onHouseChange = (val: string) => {
    updateFilter('house', val)
    if (val === 'Both Houses') updateFilter('lsTerm', 18)
  }
  const onTermChange = (val: string) => updateFilter('lsTerm', Number(val))

  const closeDrawer = useCallback(() => setIsOpen(false), [])

  // Close the drawer and the filters popover on route change
  useEffect(() => {
    setIsOpen(false)
    setFiltersOpen(false)
  }, [pathname])

  // The bar/drawer switch is pure CSS; this only resets open state across the breakpoint.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ)
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsOpen(false)
      else setFiltersOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Drawer focus management: focus moves in on open and back to the toggle on close.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true
      drawerCloseRef.current?.focus()
      return undefined
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false
      const active = document.activeElement
      const toggleVisible = toggleRef.current && toggleRef.current.offsetParent !== null
      if (
        toggleVisible &&
        (!active || active === document.body || drawerRef.current?.contains(active))
      ) {
        toggleRef.current?.focus()
      }
    }
    return undefined
  }, [isOpen])

  // Lock page scroll while the drawer is open (mobile layout only). Crossing into
  // the desktop layout closes the drawer, which releases the lock.
  useEffect(() => {
    if (!isOpen || window.matchMedia(DESKTOP_MQ).matches) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [isOpen])

  // Escape closes whichever overlay is open
  useEffect(() => {
    if (!isOpen && !filtersOpen) return undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (isOpen) setIsOpen(false)
      if (filtersOpen) {
        setFiltersOpen(false)
        filtersBtnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, filtersOpen])

  // Filters popover: close on outside click
  useEffect(() => {
    if (!filtersOpen) return undefined
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (filtersRef.current?.contains(target)) return
      if (filtersBtnRef.current?.contains(target)) return
      setFiltersOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [filtersOpen])

  // Keep Tab inside the open drawer
  const onDrawerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !drawerRef.current) return
    const nodes = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  // Fetch available LS terms for selector
  useEffect(() => {
    let mounted = true
    const LS_KEY = 'mplads_terms'
    const TS_KEY = 'mplads_terms_ts'
    const MAX_AGE_MS = 24 * 60 * 60 * 1000 // 24h

    const fromCache = () => {
      try {
        const raw = localStorage.getItem(LS_KEY)
        const ts = Number(localStorage.getItem(TS_KEY) || 0)
        if (!raw) return null
        if (Date.now() - ts > MAX_AGE_MS) return null
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed) || parsed.length === 0) return null
        return parsed
      } catch {
        return null
      }
    }

    const toCache = (terms: number[]) => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(terms))
        localStorage.setItem(TS_KEY, String(Date.now()))
      } catch {
        /* ignore */
      }
    }

    const loadTerms = async () => {
      const cached = fromCache()
      if (cached && mounted) {
        const normalized = normalizeTerms(cached)
        if (normalized.length) {
          setAvailableTerms(normalized)
          if (!filters.lsTerm) updateFilter('lsTerm', Number(normalized[0]))
        }
      }

      try {
        setLoadingTerms(true)
        const resp = await mpladsAPI.getTerms()
        const normalized = normalizeTerms(resp?.data)
        if (mounted && normalized.length > 0) {
          setAvailableTerms(normalized)
          toCache(normalized)
          if (!filters.lsTerm) updateFilter('lsTerm', Number(normalized[0]))
        }
      } catch {
        // stick to cache/fallback
      } finally {
        if (mounted) setLoadingTerms(false)
      }
    }
    loadTerms()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isOverview = pathname === '/mplads' || pathname === '/mplads/'

  // Overview is active only on its exact path; sections stay active on their detail pages.
  const isActive = (path: string) =>
    path === '/mplads' ? isOverview : pathname === path || pathname.startsWith(`${path}/`)

  // House/Term filters do not apply to an individual MP's page
  const onMPDetail = pathname.startsWith('/mplads/mps/')

  const filtersSummary = house === 'Lok Sabha' ? `Lok Sabha · ${formatTermOrdinal(lsTerm)}` : house

  const renderFilterFields = (prefix: string) => (
    <>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${prefix}-house`}
          className="text-[0.8125rem] font-semibold text-foreground"
        >
          House
        </label>
        <NativeSelect
          id={`${prefix}-house`}
          value={house}
          onChange={e => onHouseChange(e.target.value)}
        >
          {HOUSES.map(h => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${prefix}-term`}
          className="text-[0.8125rem] font-semibold text-foreground"
        >
          Lok Sabha term
        </label>
        <NativeSelect
          id={`${prefix}-term`}
          value={String(lsTerm)}
          onChange={e => onTermChange(e.target.value)}
          disabled={termDisabled}
          aria-describedby={`${prefix}-term-hint`}
        >
          {availableTerms.map(t => (
            <option key={String(t)} value={String(t)}>
              {formatTermOrdinal(t)}
            </option>
          ))}
        </NativeSelect>
        <p id={`${prefix}-term-hint`} className="m-0 text-xs text-muted-foreground">
          {house === 'Lok Sabha'
            ? 'Applies to Lok Sabha data.'
            : 'Choose Lok Sabha to change the term.'}
        </p>
      </div>
    </>
  )

  return (
    <div className="contents">
      <header className="sticky top-0 z-[999] border-b bg-background/[0.92] backdrop-blur-[8px]">
        <nav className="flex min-h-16 items-center gap-3 px-4 py-2 lg:px-6" aria-label="MPLADS">
          <Link to="/mplads" className={`${BRAND} mr-auto`}>
            <span className={`${BRAND_TITLE} xl:text-2xl`}>MPLADS Dashboard</span>
            <span className={BRAND_SUB}>Empowered Indian</span>
          </Link>

          <ul className="m-0 hidden min-w-0 list-none items-center gap-1 p-0 lg:flex">
            {NAV_ITEMS.map(item => {
              const active = isActive(item.path)
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-muted hover:text-foreground data-[active]:bg-primary/10 data-[active]:font-semibold data-[active]:text-primary"
                    data-active={active || undefined}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span
                      className="hidden xl:inline-flex [&_svg]:h-4 [&_svg]:w-4"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>{item.title}</span>
                  </Link>
                </li>
              )
            })}
          </ul>

          {!onMPDetail && (
            <div className="relative hidden shrink-0 lg:block">
              <button
                ref={filtersBtnRef}
                type="button"
                className="group inline-flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted aria-expanded:bg-muted [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0"
                aria-expanded={filtersOpen}
                aria-controls={filtersPanelId}
                aria-haspopup="dialog"
                aria-label={`House and term filters: ${filtersSummary}`}
                onClick={() => setFiltersOpen(o => !o)}
              >
                <SlidersHorizontal aria-hidden="true" />
                <span>Filters</span>
                <span className="hidden font-normal text-muted-foreground min-[1440px]:inline">
                  {filtersSummary}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground transition-transform group-aria-expanded:rotate-180"
                />
              </button>
              {filtersOpen && (
                <div
                  ref={filtersRef}
                  id={filtersPanelId}
                  role="dialog"
                  aria-label="House and term filters"
                  className="absolute right-0 top-[calc(100%+8px)] z-[1] flex w-[280px] flex-col gap-4 rounded-xl border bg-background p-4 shadow-[0_10px_30px_-10px_rgb(15_23_42/0.25)]"
                >
                  {renderFilterFields(`${uid}-desktop`)}
                </div>
              )}
            </div>
          )}

          <button
            ref={toggleRef}
            type="button"
            className={`${TOGGLE} lg:hidden`}
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isOpen}
            aria-controls={drawerId}
            onClick={() => setIsOpen(o => !o)}
          >
            {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </nav>

        <nav className="border-t px-4 py-2 text-sm lg:px-6" aria-label="Breadcrumb">
          <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
            <li>
              <Link to="/" className={CRUMB_LINK}>
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted-foreground/60">
              /
            </li>
            <li>
              {isOverview ? (
                <span aria-current="page" className="font-medium text-foreground">
                  MPLADS
                </span>
              ) : (
                <Link to="/mplads" className={CRUMB_LINK}>
                  MPLADS
                </Link>
              )}
            </li>
            {!isOverview && (
              <>
                <li aria-hidden="true" className="text-muted-foreground/60">
                  /
                </li>
                <li>
                  <span aria-current="page" className="font-medium text-foreground">
                    {getBreadcrumbLabel(pathname)}
                  </span>
                </li>
              </>
            )}
          </ol>
        </nav>
      </header>

      {isOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/50 lg:hidden"
          aria-hidden="true"
          onClick={closeDrawer}
        />
      )}

      <div
        ref={drawerRef}
        id={drawerId}
        className="invisible fixed inset-y-0 left-0 z-[1001] flex w-[min(85vw,320px)] -translate-x-full flex-col border-r bg-background shadow-[4px_0_24px_rgb(15_23_42/0.15)] [transition:transform_0.25s_cubic-bezier(0.4,0,0.2,1),visibility_0s_linear_0.25s] motion-reduce:![transition:none] data-[open]:visible data-[open]:translate-x-0 data-[open]:[transition:transform_0.25s_cubic-bezier(0.4,0,0.2,1),visibility_0s] lg:hidden"
        data-open={isOpen || undefined}
        role="dialog"
        aria-modal={isOpen ? true : undefined}
        aria-label="Site menu"
        aria-hidden={!isOpen}
        inert={!isOpen}
        onKeyDown={onDrawerKeyDown}
      >
        <div className="flex min-h-16 items-center justify-between gap-3 border-b px-4 py-2">
          <div className={BRAND}>
            <span className={BRAND_TITLE}>MPLADS</span>
            <span className={BRAND_SUB}>Empowered Indian</span>
          </div>
          <button
            ref={drawerCloseRef}
            type="button"
            className={TOGGLE}
            aria-label="Close menu"
            onClick={closeDrawer}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!onMPDetail && (
            <section
              className="mb-4 flex flex-col gap-4 border-b pb-4"
              aria-label="House and term filters"
            >
              {renderFilterFields(`${uid}-drawer`)}
            </section>
          )}

          <nav aria-label="MPLADS menu">
            {DRAWER_GROUPS.map(group => (
              <div key={group.category} className="[&+&]:mt-4">
                <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  {group.label}
                </p>
                <ul className="m-0 list-none p-0">
                  {NAV_ITEMS.filter(i => i.category === group.category).map(item => {
                    const active = isActive(item.path)
                    return (
                      <li key={item.path}>
                        <Link
                          to={item.path}
                          className="group flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium text-foreground no-underline transition-colors hover:bg-muted hover:text-foreground data-[active]:bg-primary/10 data-[active]:font-semibold data-[active]:text-primary"
                          data-active={active || undefined}
                          aria-current={active ? 'page' : undefined}
                          onClick={closeDrawer}
                        >
                          <span
                            className="inline-flex text-muted-foreground group-data-[active]:text-primary [&_svg]:h-[18px] [&_svg]:w-[18px]"
                            aria-hidden="true"
                          >
                            {item.icon}
                          </span>
                          <span>{item.title}</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}

export default NavigationSimple
