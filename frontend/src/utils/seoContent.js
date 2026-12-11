// Page metadata (title, description, canonical path, JSON-LD) for SEO.
//
// Plain dependency-free ESM on purpose: it is imported both by React pages (through
// <Seo />) and by scripts/prerender.mjs at build time, so the prerendered HTML and the
// client-rendered head always carry identical metadata.

export const SITE_URL = 'https://empoweredindian.in'
export const SITE_NAME = 'Empowered Indian'
export const DEFAULT_TITLE = 'Empowered Indian - Making Government Data Accessible'
export const DEFAULT_DESCRIPTION =
  'Empowered Indian makes government data accessible through searchable public datasets, citizen-friendly dashboards, MP profiles, MPLADS spending, and state-wise development work.'
export const DEFAULT_OG_DESCRIPTION =
  'Search public datasets, understand government spending, and explore citizen-friendly dashboards built to make Indian government data accessible.'
export const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`
export const TITLE_SUFFIX = ` | ${SITE_NAME}`

const ORGANIZATION_REF = { '@type': 'Organization', name: SITE_NAME, url: SITE_URL }

/** Canonical absolute URL for a route path: no query/hash, no trailing slash (except "/"). */
export const canonicalUrl = (path = '/') => {
  let clean = String(path || '/').split(/[?#]/)[0]
  if (!clean.startsWith('/')) clean = `/${clean}`
  clean = clean.replace(/\/{2,}/g, '/')
  if (clean.length > 1) clean = clean.replace(/\/+$/, '')
  return `${SITE_URL}${clean}`
}

/** Appends " | Empowered Indian" unless the title already names the site. */
export const withSiteName = (title = '') => {
  const t = String(title || '').trim()
  if (!t) return DEFAULT_TITLE
  return t.includes(SITE_NAME) ? t : `${t}${TITLE_SUFFIX}`
}

const isAllCaps = str => /[A-Z]/.test(str) && str === str.toUpperCase()

/** "ANDREW J. SYNGKON" -> "Andrew J. Syngkon"; mixed-case input is left alone. */
export const displayName = (value = '') => {
  const str = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!isAllCaps(str)) return str
  return str
    .toLowerCase()
    .replace(/(^|[\s\-(/.])([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`)
    .replace(/\((sc|st)\)/gi, m => m.toUpperCase())
}

const ordinal = n => {
  const num = Number(n)
  if (!Number.isFinite(num) || num <= 0) return ''
  const s = ['th', 'st', 'nd', 'rd']
  const v = num % 100
  return num + (s[(v - 20) % 10] || s[v] || s[0])
}

const trimNumber = (value, digits) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(value)

/** Indian units for prose: "₹14.7 crore", "₹9.8 lakh", "₹12,345". */
export const formatInrWords = amount => {
  const n = Number(amount)
  if (!Number.isFinite(n) || n === 0) return '₹0'
  const abs = Math.abs(n)
  if (abs >= 1e7) return `₹${trimNumber(n / 1e7, abs >= 1e9 ? 0 : 2)} crore`
  if (abs >= 1e5) return `₹${trimNumber(n / 1e5, 1)} lakh`
  return `₹${trimNumber(n, 0)}`
}

export const formatCount = n => trimNumber(Number(n) || 0, 0)

export const formatPercent = n => `${trimNumber(Number(n) || 0, 1)}%`

/** Escape JSON for safe embedding inside <script type="application/ld+json">. */
export const serializeJsonLd = data =>
  JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')

export const breadcrumbList = items => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: canonicalUrl(item.path),
  })),
})

export const buildStateSlug = state =>
  String(state || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')

/** "18th Lok Sabha" / "Lok Sabha" / "Rajya Sabha" */
export const houseLabel = (mp, lsTerm) => {
  const house = String(mp?.house || '')
  if (/rajya/i.test(house)) return 'Rajya Sabha'
  if (/lok/i.test(house)) {
    const term = ordinal(lsTerm || mp?.lsTerm || mp?.ls_term)
    return term ? `${term} Lok Sabha` : 'Lok Sabha'
  }
  return house
}

/** Plain facts about an MP, shared by the head metadata and the prerendered body. */
export const mpFacts = (mp, { lsTerm } = {}) => {
  const isRajyaSabha = /rajya/i.test(String(mp?.house || ''))
  return {
    name: displayName(mp?.name || mp?.mpName || ''),
    constituency: displayName(mp?.constituency || ''),
    state: mp?.state || '',
    isRajyaSabha,
    house: houseLabel(mp, lsTerm),
    allocated: Number(mp?.allocatedAmount ?? mp?.totalAllocated ?? 0) || 0,
    recommendedAmount: Number(mp?.totalRecommendedAmount ?? 0) || 0,
    spent: Number(mp?.totalExpenditure ?? 0) || 0,
    utilization: Number(mp?.utilizationPercentage ?? 0) || 0,
    completed: Number(mp?.completedWorksCount ?? 0) || 0,
    recommended: Number(mp?.recommendedWorksCount ?? 0) || 0,
  }
}

/** "Andrew J. Syngkon, MP for Shillong (Meghalaya)" / "..., Rajya Sabha MP from Assam" */
export const mpIntro = f =>
  f.isRajyaSabha
    ? `${f.name}, Rajya Sabha MP from ${f.state},`
    : `${f.name}, MP for ${f.constituency} (${f.state}),`

/**
 * Metadata for an MP detail page.
 * @param {object} mp MP record (detail or summary API shape)
 * @param {{ slug: string, lsTerm?: number }} opts slug = human slug used in the URL
 */
export const buildMpSeo = (mp, { slug, lsTerm } = {}) => {
  const f = mpFacts(mp, { lsTerm })
  const path = `/mplads/mps/${slug}`
  // Plain search words first ("<name> MP fund", amounts, works), then the seat.
  const seat = f.isRajyaSabha ? `Rajya Sabha, ${f.state}` : f.constituency
  const title =
    `${f.name} MP fund (MPLADS): ${formatInrWords(f.allocated)} allocated, ` +
    `${formatInrWords(f.spent)} spent, ${formatCount(f.completed)} works — ${seat}${TITLE_SUFFIX}`
  const description =
    `How much has ${f.name} spent? ${mpIntro(f)} got ${formatInrWords(f.allocated)} ` +
    `in MP fund (MPLADS), has spent ${formatInrWords(f.spent)} and completed ` +
    `${formatCount(f.completed)} of ${formatCount(f.recommended)} works. See every project.`

  const jsonLd = [
    breadcrumbList([
      { name: 'Home', path: '/' },
      { name: 'MPLADS', path: '/mplads' },
      { name: 'MPs', path: '/mplads/mps' },
      { name: f.name, path },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: f.name,
      url: canonicalUrl(path),
      jobTitle: `Member of Parliament, ${f.isRajyaSabha ? 'Rajya Sabha' : 'Lok Sabha'}`,
      memberOf: {
        '@type': 'GovernmentOrganization',
        name: f.isRajyaSabha ? 'Rajya Sabha' : 'Lok Sabha',
      },
      ...(f.state
        ? {
            workLocation: {
              '@type': 'Place',
              name: f.isRajyaSabha ? f.state : `${f.constituency}, ${f.state}`,
              ...(f.isRajyaSabha ? {} : { containedInPlace: { '@type': 'State', name: f.state } }),
            },
          }
        : {}),
    },
  ]

  return { title, description, path, jsonLd, type: 'profile' }
}

export const buildMpNotFoundSeo = () => ({
  title: `MP not found${TITLE_SUFFIX}`,
  description: 'The MP you are looking for could not be found or may have been removed.',
  noindex: true,
})

export const stateFacts = (stateInfo, stateName) => ({
  state: stateInfo?.state || stateName || '',
  mpCount: Number(stateInfo?.mpCount ?? stateInfo?.totalMPs ?? 0) || 0,
  allocated: Number(stateInfo?.totalAllocated ?? 0) || 0,
  spent: Number(stateInfo?.totalExpenditure ?? 0) || 0,
  utilization: Number(stateInfo?.utilizationPercentage ?? 0) || 0,
  completed: Number(stateInfo?.completedWorksCount ?? stateInfo?.totalWorksCompleted ?? 0) || 0,
  recommended: Number(stateInfo?.recommendedWorksCount ?? 0) || 0,
})

/**
 * Metadata for a state detail page.
 * @param {object} stateInfo row from /summary/states
 * @param {{ slug: string, stateName?: string, dateModified?: string }} opts
 */
export const buildStateSeo = (stateInfo, { slug, stateName, dateModified } = {}) => {
  const f = stateFacts(stateInfo, stateName)
  const path = `/mplads/states/${slug}`
  const title = `MPLADS ${f.state}: MP fund spending by constituency${TITLE_SUFFIX}`
  const description =
    `How much have MPs in ${f.state} spent? ${formatCount(f.mpCount)} MPs got ` +
    `${formatInrWords(f.allocated)} in MP fund (MPLADS), spent ${formatInrWords(f.spent)} ` +
    `and completed ${formatCount(f.completed)} of ${formatCount(f.recommended)} works. ` +
    `Compare every MP and constituency.`

  const jsonLd = [
    breadcrumbList([
      { name: 'Home', path: '/' },
      { name: 'MPLADS', path: '/mplads' },
      { name: 'States', path: '/mplads/states' },
      { name: f.state, path },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: `MPLADS fund allocation, expenditure and works in ${f.state}`,
      description:
        `Member of Parliament Local Area Development Scheme (MPLADS) data for ${f.state}: ` +
        'funds allocated to each MP, amounts recommended and spent, and the number of works ' +
        'recommended and completed, compiled from the official MPLADS portal.',
      url: canonicalUrl(path),
      isAccessibleForFree: true,
      creator: ORGANIZATION_REF,
      spatialCoverage: { '@type': 'Place', name: `${f.state}, India` },
      variableMeasured: [
        'Funds allocated',
        'Funds recommended',
        'Expenditure',
        'Fund utilisation',
        'Works recommended',
        'Works completed',
      ],
      ...(dateModified ? { dateModified } : {}),
    },
  ]

  return { title, description, path, jsonLd }
}

export const buildStateNotFoundSeo = stateName => ({
  title: `${stateName ? `${stateName}: ` : ''}State not found${TITLE_SUFFIX}`,
  description: 'No MPLADS data was found for this state.',
  noindex: true,
})

export const buildDashboardSeo = () => ({
  title: `MPLADS dashboard: how much has my MP spent?${TITLE_SUFFIX}`,
  description:
    'Check how much your MP got and spent from the MP fund (MPLADS), and how many works were completed, for every MP, state and constituency in India.',
  path: '/mplads',
  jsonLd: [
    breadcrumbList([
      { name: 'Home', path: '/' },
      { name: 'MPLADS', path: '/mplads' },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'MPLADS fund allocation, expenditure and works in India',
      description:
        'Member of Parliament Local Area Development Scheme (MPLADS) data for all Lok Sabha and ' +
        'Rajya Sabha MPs: funds allocated, amounts recommended and spent, and works recommended ' +
        'and completed, by MP, state and constituency, compiled from the official MPLADS portal.',
      url: canonicalUrl('/mplads'),
      isAccessibleForFree: true,
      creator: ORGANIZATION_REF,
      spatialCoverage: { '@type': 'Place', name: 'India' },
      variableMeasured: [
        'Funds allocated',
        'Funds recommended',
        'Expenditure',
        'Fund utilisation',
        'Works recommended',
        'Works completed',
      ],
    },
  ],
})
