// Generates the sitemap index (public/sitemap.xml) and its section sitemaps:
//   sitemap-static.xml, sitemap-states.xml, sitemap-mps-<house/term>.xml
//
// Runs before `vite build` (public/ is copied into dist/). If the API is slow or down the
// committed sitemap files are left untouched and the build continues; set
// SITEMAP_REQUIRE_DYNAMIC=true to fail instead.

import { readdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { SITE_URL as CANONICAL_ORIGIN, canonicalUrl } from '../src/utils/seoContent.js'
import { GUIDES } from '../src/content/guides.js'
import { FRONTEND_DIR, SITE_URL, loadSeoData, mpEntries, stateEntries } from './lib/seo-data.mjs'

const PUBLIC_DIR = path.join(FRONTEND_DIR, 'public')
const XMLNS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
const MAX_URLS_PER_SITEMAP = 50000

// Static routes (not /mplads/search: it is noindex). `data: true` = content changes with each data sync (gets <lastmod>).
const STATIC_ROUTES = [
  { path: '/' },
  { path: '/mplads', data: true },
  { path: '/mplads/mps', data: true },
  { path: '/mplads/states', data: true },
  { path: '/mplads/track-area', data: true },
  { path: '/mplads/compare', data: true },
  { path: '/mplads/report' },
  { path: '/about-us' },
  { path: '/faq' },
  { path: '/privacy-policy' },
  { path: '/terms-of-service' },
  // MPLADS guides (src/content/guides.js).
  ...GUIDES.map(guide => ({ path: guide.path })),
]

const escapeXml = value =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

// canonicalUrl() targets the production origin; honour a SITEMAP_SITE_URL override.
const absoluteUrl = routePath =>
  `${SITE_URL}${canonicalUrl(routePath).slice(CANONICAL_ORIGIN.length)}`

const entryXml = (tag, { loc, lastmod }) =>
  [
    `  <${tag}>`,
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : null,
    `  </${tag}>`,
  ]
    .filter(Boolean)
    .join('\n')

const urlsetXml = urls => {
  const seen = new Set()
  const body = urls
    .filter(({ loc }) => !seen.has(loc) && seen.add(loc))
    .map(url => entryXml('url', url))
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${XMLNS}">\n${body}\n</urlset>\n`
}

const sitemapIndexXml = sitemaps =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="${XMLNS}">\n${sitemaps
    .map(sitemap => entryXml('sitemap', sitemap))
    .join('\n')}\n</sitemapindex>\n`

const buildSections = data => {
  const lastmod = data.lastSync || undefined
  const sections = [
    {
      file: 'sitemap-static.xml',
      urls: STATIC_ROUTES.map(route => ({
        loc: absoluteUrl(route.path),
        lastmod: route.data ? lastmod : undefined,
      })),
    },
    {
      file: 'sitemap-states.xml',
      urls: stateEntries(data).map(({ slug }) => ({
        loc: absoluteUrl(`/mplads/states/${slug}`),
        lastmod,
      })),
    },
  ]

  const byGroup = new Map()
  for (const { slug, group } of mpEntries(data)) {
    if (!byGroup.has(group.key)) byGroup.set(group.key, [])
    byGroup.get(group.key).push({ loc: absoluteUrl(`/mplads/mps/${slug}`), lastmod })
  }
  for (const group of data.mpGroups) {
    const urls = byGroup.get(group.key) || []
    if (urls.length) sections.push({ file: `sitemap-mps-${group.key}.xml`, urls })
  }

  for (const section of sections) {
    if (section.urls.length > MAX_URLS_PER_SITEMAP) {
      throw new Error(
        `${section.file} has ${section.urls.length} URLs (max ${MAX_URLS_PER_SITEMAP})`
      )
    }
  }
  return sections
}

const run = async () => {
  let data
  try {
    data = await loadSeoData({ useCache: false })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (process.env.SITEMAP_REQUIRE_DYNAMIC === 'true') {
      throw new Error(`Failed to fetch dynamic sitemap routes: ${message}`)
    }
    console.warn(`Warning: keeping the committed sitemap files. API data unavailable: ${message}`)
    return
  }

  const sections = buildSections(data)
  const index = sections.map(section => ({
    loc: absoluteUrl(`/${section.file}`),
    lastmod: section.urls.some(url => url.lastmod) ? data.lastSync : undefined,
  }))

  // Remove section files from a previous run that are no longer referenced (e.g. a term change).
  const keep = new Set(sections.map(section => section.file))
  for (const file of await readdir(PUBLIC_DIR)) {
    if (/^sitemap-.+\.xml$/.test(file) && !keep.has(file)) {
      await unlink(path.join(PUBLIC_DIR, file))
    }
  }

  await Promise.all(
    sections.map(section =>
      writeFile(path.join(PUBLIC_DIR, section.file), urlsetXml(section.urls), 'utf8')
    )
  )
  await writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapIndexXml(index), 'utf8')

  const total = sections.reduce((sum, section) => sum + section.urls.length, 0)
  console.log(
    `Generated sitemap index with ${sections.length} sitemaps, ${total} URLs, lastmod ${
      data.lastSync || 'n/a'
    }: ${sections.map(section => `${section.file}=${section.urls.length}`).join(', ')}`
  )
}

run().catch(error => {
  console.error(error)
  process.exit(1)
})
