// Metadata and crawlable summaries for the site's fixed pages (home, MPLADS index pages,
// guides, about/FAQ/legal).
//
// Plain dependency-free ESM, like seoContent.js: React pages read their <Seo /> props
// from here, and scripts/prerender.mjs writes the same title, description, canonical and
// JSON-LD into dist/<route>.html, together with a short plain-HTML summary and links, so
// crawlers get page-specific HTML without running JavaScript.

import { breadcrumbList, buildDashboardSeo, buildStateSlug } from './seoContent.js'
import { GUIDES } from '../content/guides.js'

/** States and UTs as named in the MPLADS data (state slugs come from these names). */
export const STATE_NAMES = [
  'Andaman And Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu And Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'The Dadra And Nagar Haveli And Daman And Diu',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

/** "Jammu And Kashmir" -> "Jammu and Kashmir"; "The Dadra..." -> "Dadra ..." */
export const stateLabel = name =>
  String(name || '')
    .replace(/^The\s+/, '')
    .replace(/\b(And|Of)\b/g, word => word.toLowerCase())

/** [{ name, label, path }] for every state, A→Z by label. */
export const stateLinks = () =>
  STATE_NAMES.map(name => ({
    name,
    label: stateLabel(name),
    path: `/mplads/states/${buildStateSlug(name)}`,
  })).sort((a, b) => a.label.localeCompare(b.label))

/** Main MPLADS sections, linked from the home page, the dashboard and prerendered pages. */
export const MPLADS_SECTION_LINKS = [
  { label: 'MPLADS dashboard', path: '/mplads' },
  { label: 'All MPs', path: '/mplads/mps' },
  { label: 'All states', path: '/mplads/states' },
  { label: 'Find projects in your area', path: '/mplads/track-area' },
  { label: 'Compare MPs and constituencies', path: '/mplads/compare' },
  ...GUIDES.map(guide => ({ label: guide.linkLabel, path: guide.path })),
]

const crumbs = (...items) => breadcrumbList([{ name: 'Home', path: '/' }, ...items])
const MPLADS_CRUMB = { name: 'MPLADS', path: '/mplads' }

const WEBSITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Empowered Indian',
  url: 'https://empoweredindian.in/',
}

/**
 * One entry per fixed route. `seo` feeds <Seo /> and the prerendered head; `heading`,
 * `intro` and `links` make the prerendered body (the React page replaces it on mount).
 */
const STATIC_PAGES = {
  '/': {
    seo: {
      title: 'Empowered Indian: track how your MP spends the MP fund (MPLADS)',
      description:
        'See how much MP fund (MPLADS) money your MP has received and spent, and the projects in your area. Browse MPs, states and constituencies with official data.',
      path: '/',
      jsonLd: [WEBSITE_JSON_LD],
    },
    heading: 'Empowered Indian',
    intro:
      'Making government data accessible, understandable and actionable for every citizen. Start with the MP fund (MPLADS): see how much your MP got, how much was spent and which works were completed.',
    links: 'sections+states',
  },
  '/mplads': {
    seo: buildDashboardSeo(),
    heading: 'MPLADS dashboard',
    intro:
      'How much has my MP spent? Funds allocated, money spent and works completed under the Members of Parliament Local Area Development Scheme (MPLADS), for every MP, state and constituency in India.',
    links: 'sections+states',
  },
  '/mplads/mps': {
    seo: {
      title: 'All MPs: MP fund (MPLADS) spending by MP',
      description:
        "How much has your MP spent? See every MP's fund (MPLADS) allocation, money spent and works completed, and filter by house or utilization.",
      path: '/mplads/mps',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Browse MPs', path: '/mplads/mps' }),
    },
    heading: 'All MPs',
    intro:
      'MP fund (MPLADS) allocation, spending and works completed for every Lok Sabha and Rajya Sabha MP. Pick a state to see its MPs.',
    links: 'states+sections',
  },
  '/mplads/states': {
    seo: {
      title: 'MPLADS by state: MP fund spending in every state',
      description:
        'How much have MPs spent in your state? Compare MP fund (MPLADS) allocation, spending and works completed across all states and UTs.',
      path: '/mplads/states',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Browse States', path: '/mplads/states' }),
    },
    heading: 'MPLADS by state',
    intro:
      'MP fund (MPLADS) allocation, spending and works completed in every state and union territory.',
    links: 'states+sections',
  },
  '/mplads/track-area': {
    seo: {
      title: 'Find MPLADS projects in your area',
      description:
        'Pick your constituency to see every MPLADS project recommended or completed there, with cost, year and payments.',
      path: '/mplads/track-area',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Find Projects', path: '/mplads/track-area' }),
    },
    heading: 'Find MPLADS projects in your area',
    intro:
      'Choose your state and constituency to see every work your MP recommended there, what it cost, and whether it was completed and paid for.',
    links: 'sections+states',
  },
  '/mplads/compare': {
    seo: {
      title: 'Compare MPs: MP fund (MPLADS) spending side by side',
      description:
        'Compare how much MPs were allocated, spent and completed from their MP fund (MPLADS).',
      path: '/mplads/compare',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Compare', path: '/mplads/compare' }),
    },
    heading: 'Compare MPs and constituencies',
    intro:
      'Put MPs or constituencies side by side to compare how much MP fund (MPLADS) they received, spent and turned into completed works.',
    links: 'sections',
  },
  '/mplads/search': {
    seo: {
      title: 'Search MPs',
      description:
        'Search MPs by name, constituency or state and see how much of their MP fund was spent.',
      noindex: true,
      path: '/mplads/search',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Search', path: '/mplads/search' }),
    },
    heading: 'Search MPLADS data',
    intro: 'Search by MP name, constituency, state or work.',
    links: 'sections',
  },
  '/mplads/report': {
    seo: {
      title: 'Report an issue or send feedback',
      description:
        'Spotted wrong MPLADS data or a problem with the site? Tell us and we will look into it.',
      path: '/mplads/report',
      jsonLd: crumbs(MPLADS_CRUMB, { name: 'Report an Issue', path: '/mplads/report' }),
    },
    heading: 'Report an issue',
    intro:
      'Tell us about a wrong figure, a missing work or a project that does not match what is on the ground.',
    links: 'sections',
  },
  '/about-us': {
    seo: {
      title: 'About Us',
      description:
        'Empowered Indian is a citizen-first transparency platform that makes Indian government data, from MPLADS fund utilisation to MP profiles, visible, searchable and accountable.',
      path: '/about-us',
      jsonLd: crumbs({ name: 'About Us', path: '/about-us' }),
    },
    heading: 'About Empowered Indian',
    intro:
      'An open-source project that turns public government data, starting with the MP fund (MPLADS), into clear dashboards anyone can search.',
    links: 'sections',
  },
  '/faq': {
    seo: {
      title: 'FAQ: MPLADS, the MP fund and this site',
      description:
        'Answers to common questions about MPLADS (the MP fund), how much MPs get and spend, where the data comes from, and how to use the Empowered Indian dashboard.',
      path: '/faq',
      jsonLd: crumbs({ name: 'FAQ', path: '/faq' }),
    },
    heading: 'Frequently asked questions',
    intro:
      'How MPLADS works, what the fund can pay for, the limits and time frames, and how to read the figures on this site.',
    links: 'sections',
  },
  '/privacy-policy': {
    seo: {
      title: 'Privacy Policy',
      description:
        'How Empowered Indian collects, uses and protects information when you browse government data, subscribe to updates or contact us.',
      path: '/privacy-policy',
    },
    heading: 'Privacy policy',
    intro: 'How Empowered Indian collects, uses and protects information.',
    links: 'sections',
  },
  '/terms-of-service': {
    seo: {
      title: 'Terms of Service',
      description:
        'The terms for using Empowered Indian and its MPLADS (MP fund) data, including how the data may be used and our disclaimers.',
      path: '/terms-of-service',
    },
    heading: 'Terms of service',
    intro: 'The terms for using Empowered Indian and its data.',
    links: 'sections',
  },
}

for (const guide of GUIDES) {
  STATIC_PAGES[guide.path] = {
    seo: guide.seo,
    heading: guide.heading,
    intro: guide.intro,
    guide,
    links: 'sections',
  }
}

/** Metadata for a fixed route (see STATIC_PAGES); throws for an unknown route. */
export const buildStaticPageSeo = path => {
  const page = STATIC_PAGES[path]
  if (!page) throw new Error(`No static page metadata for ${path}`)
  return page.seo
}

/** [path, page] for every fixed route, for scripts/prerender.mjs. */
export const staticPages = () => Object.entries(STATIC_PAGES)
