// Post-build prerender of the site's pages for crawlers and link previews.
//
// It copies dist/index.html to
//   dist/<route>.html               -> fixed routes (src/utils/sitePages.js), e.g. /mplads, /faq
//   dist/index.html                 -> rewritten in place for the home page "/"
//   dist/mplads/mps/<slug>.html     -> served by Cloudflare Pages at /mplads/mps/<slug>
//   dist/mplads/states/<slug>.html  -> served at /mplads/states/<slug>
// with page-specific <title>, description, canonical, Open Graph/Twitter tags, JSON-LD and
// a plain-HTML summary inside #root. The SPA mounts with createRoot(), which replaces the
// summary on first render (no hydration involved).
//
// Why "<slug>.html" and not "<slug>/index.html": Pages serves /x/index.html at "/x/" and
// 308-redirects "/x" to "/x/", which would redirect every canonical (slash-less) URL.
// "/x.html" is served at "/x" directly ("/x.html" and "/x/" redirect to "/x").
//
// Never fails the build: if the API is unavailable the pages are simply not prerendered
// and those URLs keep falling back to the SPA shell via _redirects.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  DEFAULT_TITLE,
  buildMpSeo,
  buildStateSeo,
  canonicalUrl,
  formatCount,
  formatInrWords,
  mpFacts,
  serializeJsonLd,
  stateFacts,
  withSiteName,
} from '../src/utils/seoContent.js'
import { MPLADS_SECTION_LINKS, staticPages, stateLinks } from '../src/utils/sitePages.js'
import { parseInlineLinks } from '../src/content/guides.js'
import { FRONTEND_DIR, loadSeoData, mpEntries, stateEntries } from './lib/seo-data.mjs'

const DIST_DIR = path.join(FRONTEND_DIR, process.env.PRERENDER_OUT_DIR || 'dist')
const WRITE_CONCURRENCY = 32

const escapeHtml = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const replaceOnce = (html, pattern, replacement, label) => {
  if (!pattern.test(html)) throw new Error(`index.html template is missing ${label}`)
  // Function replacements so "$" in page text is never treated as a substitution pattern.
  return html.replace(pattern, typeof replacement === 'function' ? replacement : () => replacement)
}

const metaContent = (html, attr, key, value) =>
  replaceOnce(
    html,
    new RegExp(`<meta\\s+${attr}="${key.replace(/[.:]/g, '\\$&')}"\\s+content="[^"]*"\\s*/?>`),
    `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`,
    `${attr}="${key}"`
  )

// JSON inside <script>: "<" escaped so text can never close the tag.
const jsonScript = (id, value) =>
  `\n    <script type="application/json" id="${id}">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`

// The MP page uses this record (same fields as GET /mplads/mps/:id) to draw its header and
// key figures at once, and to skip the slug -> id lookup; it still refetches fresh data.
const mpPrerenderData = (mp, group, slug) => ({
  kind: 'mp',
  path: `/mplads/mps/${slug}`,
  builtAt: new Date().toISOString(),
  mp: { ...mp, name: mp.mpName, lsTerm: group.lsTerm || null },
})

/**
 * <link rel="modulepreload"> for a lazily loaded route and everything it imports, so the
 * browser fetches the route's code together with the app's instead of after it.
 */
const routePreloads = (manifest, routeName, alreadyLoaded) => {
  // A route is listed under its source path, or under "_<Name>-<hash>.js" when Rollup
  // turned it into a shared chunk; both carry name: "<Name>".
  const entryKey = manifest && Object.keys(manifest).find(key => manifest[key].name === routeName)
  if (!entryKey) return ''
  const files = new Set()
  const visit = key => {
    const chunk = manifest[key]
    if (!chunk || files.has(chunk.file)) return
    files.add(chunk.file)
    for (const dep of chunk.imports || []) visit(dep)
  }
  visit(entryKey)
  return [...files]
    .filter(file => !alreadyLoaded.has(file))
    .map(file => `\n    <link rel="modulepreload" crossorigin href="/${file}" />`)
    .join('')
}

/** Rewrites the head of the built index.html for one page and swaps in the body summary. */
const renderPage = (template, seo, bodyHtml, { head = '', bodyEnd = '' } = {}) => {
  const canonical = canonicalUrl(seo.path)
  const title = withSiteName(seo.title)
  let html = template
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, '', '<title>')
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    [
      `<title>${escapeHtml(title)}</title>`,
      `<meta name="description" content="${escapeHtml(seo.description)}" />`,
      // Same rule as <Seo />: a noindex page gets no canonical.
      ...(seo.noindex
        ? ['<meta name="robots" content="noindex, follow" />']
        : [
            `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
            `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
          ]),
    ].join('\n    '),
    'meta description'
  )
  html = metaContent(html, 'property', 'og:type', seo.type || 'website')
  html = metaContent(html, 'property', 'og:title', title)
  html = metaContent(html, 'property', 'og:description', seo.description)
  html = metaContent(html, 'name', 'twitter:title', title)
  html = metaContent(html, 'name', 'twitter:description', seo.description)

  const jsonLd = []
    .concat(seo.jsonLd || [])
    .map(
      item => `<script type="application/ld+json" data-seo="page">${serializeJsonLd(item)}</script>`
    )
    .join('\n    ')
  html = replaceOnce(html, /<\/head>/, `    ${jsonLd}${head}\n  </head>`, '</head>')

  html = replaceOnce(
    html,
    /<div id="root">[\s\S]*<\/div>(\s*<\/body>)/,
    (_, tail) => `<div id="root">\n${bodyHtml}\n    </div>${bodyEnd}${tail}`,
    '#root'
  )
  return html
}

const stat = (label, value) =>
  `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`

const shell = (
  eyebrowHtml,
  inner
) => `      <div class="initial-page-shell initial-page-shell--prerendered">
        <main class="initial-page-shell__inner">
          <nav class="initial-page-shell__eyebrow" aria-label="Breadcrumb">${eyebrowHtml}</nav>
${inner}
        </main>
      </div>`

const link = (href, label) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`

/** Text with [label](href) links (src/content/guides.js) as escaped HTML. */
const richText = text =>
  parseInlineLinks(text)
    .map(part => ('href' in part ? link(part.href, part.label) : escapeHtml(part.text)))
    .join('')

const linkList = (items, indent = '            ') =>
  items.map(item => `${indent}<li>${link(item.path, item.label)}</li>`).join('\n')

const SECTION_LINKS_HTML = `
          <h2>Explore MPLADS data</h2>
          <ul class="initial-page-shell__list">
${linkList(MPLADS_SECTION_LINKS)}
          </ul>`

const STATES_HTML = `
          <h2>MPLADS spending by state</h2>
          <ul class="initial-page-shell__list">
${linkList(stateLinks())}
          </ul>`

const pct = n => `${(Number(n) || 0).toFixed(1)}%`
const mpHref = slug => `/mplads/mps/${slug}`

/**
 * Prerendered MP page: key figures, a few plain sentences putting them in context (state
 * average, rank in the state), links to the same seat in the other Lok Sabha term and to
 * other MPs from the state, so the page is useful on its own and links onward.
 */
const mpBody = (mp, group, stateSlugs, related) => {
  const f = mpFacts(mp, { lsTerm: group.lsTerm })
  const stateSlug = stateSlugs.get(f.state)
  const pending = Math.max(f.recommended - f.completed, 0)
  const unspent = Math.max(f.allocated - f.spent, 0)
  const spentShare = f.allocated > 0 ? (f.spent / f.allocated) * 100 : 0
  const seatPhrase = f.isRajyaSabha ? `from ${f.state}` : `for ${f.constituency}, ${f.state}`

  const sentences = [
    `${f.name} has spent ${formatInrWords(f.spent)} of the ${formatInrWords(f.allocated)} MP fund (MPLADS) allocated so far (${pct(spentShare)}), leaving ${formatInrWords(unspent)} not yet spent.`,
    `Works worth ${formatInrWords(f.recommendedAmount)} have been recommended: ${formatCount(f.completed)} of ${formatCount(f.recommended)} works are complete and ${formatCount(pending)} are still pending.`,
  ]
  if (related.rank && related.peerCount > 1) {
    sentences.push(
      `Among the ${formatCount(related.peerCount)} ${f.state} MPs in the ${related.peerLabel}, ${f.name} ranks ${related.rank} by money spent; on average they have spent ${formatInrWords(related.averageSpent)} each.`
    )
  }

  const otherTerm = related.otherTerm
    ? `
          <p>${escapeHtml(f.constituency)} in the ${escapeHtml(related.otherTerm.label)}: ${link(mpHref(related.otherTerm.slug), related.otherTerm.name)}.</p>`
    : ''

  const peers = related.peers.length
    ? `
          <h2>Other ${escapeHtml(related.peerLabel)} MPs from ${escapeHtml(f.state)}</h2>
          <ul class="initial-page-shell__list">
${related.peers
  .map(
    peer =>
      `            <li>${link(mpHref(peer.slug), peer.name)}${peer.seat ? ` (${escapeHtml(peer.seat)})` : ''}: ${escapeHtml(formatInrWords(peer.spent))} spent</li>`
  )
  .join('\n')}
          </ul>`
    : ''

  const links = [
    stateSlug ? link(`/mplads/states/${stateSlug}`, `MPLADS in ${f.state}`) : null,
    link('/mplads/mps', 'All MPs'),
    link('/mplads/states', 'All states'),
    link('/mplads/guides/what-is-mplads', 'What is MPLADS?'),
  ].filter(Boolean)

  return shell(
    '<a href="/mplads">MPLADS</a> / <a href="/mplads/mps">MPs</a>',
    `          <h1>${escapeHtml(f.name)}</h1>
          <p>How much has ${escapeHtml(f.name)} spent from the MP fund (MPLADS)? ${escapeHtml(f.name)} is the ${escapeHtml(f.house)} MP ${escapeHtml(seatPhrase)}.</p>
          <dl class="initial-page-shell__stats">
            ${stat('Constituency', f.isRajyaSabha ? f.state : f.constituency)}
            ${stat('State', f.state)}
            ${stat('Funds allocated', formatInrWords(f.allocated))}
            ${stat('Funds spent', formatInrWords(f.spent))}
            ${stat('Recommended for works', formatInrWords(f.recommendedAmount))}
            ${stat('Works completed', `${formatCount(f.completed)} of ${formatCount(f.recommended)}`)}
          </dl>
          <h2>MP fund (MPLADS) spending at a glance</h2>
          <p>${sentences.map(escapeHtml).join(' ')}</p>
          <p>Open the projects list on this page to see each work ${escapeHtml(f.name)} recommended, what it cost and what has been paid.</p>${otherTerm}${peers}
          <p class="initial-page-shell__links">${links.join(' · ')}</p>`
  )
}

/** Body of a fixed route: heading, intro, guide text if any, and onward links. */
const staticBody = (page, extraHtml = '') => {
  const guide = page.guide
  const guideHtml = guide
    ? [
        ...guide.sections.map(
          section => `
          <h2>${escapeHtml(section.heading)}</h2>
${section.blocks
  .map(block =>
    'ul' in block
      ? `          <ul>\n${block.ul.map(item => `            <li>${richText(item)}</li>`).join('\n')}\n          </ul>`
      : `          <p>${richText(block.p)}</p>`
  )
  .join('\n')}`
        ),
        `
          <h2>Frequently asked questions</h2>
${guide.faqs.map(faq => `          <h3>${escapeHtml(faq.q)}</h3>\n          <p>${richText(faq.a)}</p>`).join('\n')}`,
      ].join('')
    : ''
  const blocks = String(page.links || '')
    .split('+')
    .map(kind => (kind === 'states' ? STATES_HTML : kind === 'sections' ? SECTION_LINKS_HTML : ''))
    .join('')
  const crumb = page.seo.path === '/' ? 'Empowered Indian' : '<a href="/">Empowered Indian</a>'

  return shell(
    crumb,
    `          <h1>${escapeHtml(page.heading)}</h1>
          <p>${escapeHtml(page.intro)}</p>${guideHtml}${extraHtml}${blocks}`
  )
}

const stateBody = (stateInfo, mps) => {
  const f = stateFacts(stateInfo)
  const mpItems = mps
    .map(({ slug, mp, group }) => {
      const m = mpFacts(mp, { lsTerm: group.lsTerm })
      const seat = m.isRajyaSabha ? 'Rajya Sabha' : m.constituency
      return `            <li><a href="/mplads/mps/${escapeHtml(slug)}">${escapeHtml(m.name)}</a> (${escapeHtml(seat)})</li>`
    })
    .join('\n')

  return shell(
    '<a href="/mplads">MPLADS</a> / <a href="/mplads/states">States</a>',
    `          <h1>${escapeHtml(f.state)}</h1>
          <p>How much have MPs in ${escapeHtml(f.state)} spent from the MP fund (MPLADS)? Spending by MP and constituency.</p>
          <dl class="initial-page-shell__stats">
            ${stat('MPs', formatCount(f.mpCount))}
            ${stat('Funds allocated', formatInrWords(f.allocated))}
            ${stat('Funds spent', formatInrWords(f.spent))}
            ${stat('Works completed', `${formatCount(f.completed)} of ${formatCount(f.recommended)}`)}
          </dl>${
            mpItems
              ? `
          <h2>MPs from ${escapeHtml(f.state)}</h2>
          <ul class="initial-page-shell__list">
${mpItems}
          </ul>`
              : ''
          }
          <p class="initial-page-shell__links"><a href="/mplads/states">All states</a> · <a href="/mplads/mps">All MPs</a></p>`
  )
}

const PEERS_LISTED = 12

// Some 17th Lok Sabha names carry the term in the source data: "Name(17th Lok Sabha)".
const plainName = name => String(name).replace(/\s*\(\d+(?:st|nd|rd|th) Lok Sabha\)\s*$/i, '')

const groupLabel = group => (group.lsTerm ? `${ordinalTerm(group.lsTerm)} Lok Sabha` : group.house)
const ordinalTerm = n => {
  const v = Number(n) % 100
  const suffix = ['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'
  return `${n}${suffix}`
}

/**
 * For each MP: other MPs from the same state in the same house/term (by money spent),
 * the MP's rank among them, and the MP for the same seat in the other Lok Sabha term.
 */
const buildRelated = entries => {
  const byGroupState = new Map()
  const bySeat = new Map()
  for (const entry of entries) {
    const key = `${entry.group.key}|${entry.mp.state}`
    if (!byGroupState.has(key)) byGroupState.set(key, [])
    byGroupState.get(key).push(entry)
    if (entry.group.house === 'Lok Sabha' && entry.mp.constituency) {
      const seat = `${entry.mp.state}|${String(entry.mp.constituency).toLowerCase()}`
      if (!bySeat.has(seat)) bySeat.set(seat, [])
      bySeat.get(seat).push(entry)
    }
  }
  const spentOf = entry => Number(entry.mp.totalExpenditure) || 0
  for (const list of byGroupState.values()) list.sort((a, b) => spentOf(b) - spentOf(a))

  return entry => {
    const list = byGroupState.get(`${entry.group.key}|${entry.mp.state}`) || [entry]
    const rank = list.indexOf(entry) + 1
    const peers = list
      .filter(other => other !== entry)
      .slice(0, PEERS_LISTED)
      .map(other => {
        const m = mpFacts(other.mp, { lsTerm: other.group.lsTerm })
        return {
          slug: other.slug,
          name: plainName(m.name),
          seat: m.isRajyaSabha ? '' : m.constituency,
          spent: m.spent,
        }
      })
    let otherTerm = null
    if (entry.group.house === 'Lok Sabha' && entry.mp.constituency) {
      const seat = `${entry.mp.state}|${String(entry.mp.constituency).toLowerCase()}`
      const match = (bySeat.get(seat) || []).find(other => other.group.key !== entry.group.key)
      if (match) {
        otherTerm = {
          slug: match.slug,
          name: plainName(mpFacts(match.mp).name),
          label: groupLabel(match.group),
        }
      }
    }
    return {
      rank: rank > 0 ? ordinalTerm(rank) : null,
      peerCount: list.length,
      peerLabel: groupLabel(entry.group),
      averageSpent: list.reduce((sum, item) => sum + spentOf(item), 0) / list.length,
      peers,
      otherTerm,
    }
  }
}

/** /mplads/mps: links to every current Lok Sabha and Rajya Sabha MP, grouped by state. */
const currentMpsByStateHtml = data => {
  const current = new Set(
    [data.mpGroups[0]?.key, data.mpGroups.find(g => g.house === 'Rajya Sabha')?.key].filter(Boolean)
  )
  const byState = new Map()
  for (const entry of mpEntries(data)) {
    if (!current.has(entry.group.key)) continue
    if (!byState.has(entry.mp.state)) byState.set(entry.mp.state, [])
    byState.get(entry.mp.state).push(entry)
  }
  return [...byState.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map(state => {
      const items = byState
        .get(state)
        .map(({ slug, mp, group }) => {
          const m = mpFacts(mp, { lsTerm: group.lsTerm })
          const seat = m.isRajyaSabha ? 'Rajya Sabha' : m.constituency
          return `            <li>${link(mpHref(slug), m.name)} (${escapeHtml(seat)})</li>`
        })
        .join('\n')
      return `
          <h2>MPs from ${escapeHtml(state)}</h2>
          <ul class="initial-page-shell__list">
${items}
          </ul>`
    })
    .join('')
}

const runPool = async (items, limit, worker) => {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next]
      next += 1
      await worker(item)
    }
  })
  await Promise.all(runners)
}

const run = async () => {
  const started = Date.now()
  const templatePath = path.join(DIST_DIR, 'index.html')
  const template = await readFile(templatePath, 'utf8')
  if (!template.includes(`<title>${DEFAULT_TITLE}</title>`)) {
    console.warn('Warning: dist/index.html title differs from DEFAULT_TITLE in seoContent.js')
  }

  // Unknown addresses: Pages serves dist/404.html with HTTP 404 for any path that no
  // file or _redirects rule matches. The app then renders its Not Found page.
  await writeFile(
    path.join(DIST_DIR, '404.html'),
    template.replace('</head>', '    <meta name="robots" content="noindex" />\n  </head>'),
    'utf8'
  )

  // Vite build manifest (build.manifest in vite.config.js): which files each route needs.
  const manifestPath = path.join(DIST_DIR, '.vite/manifest.json')
  const manifest = await readFile(manifestPath, 'utf8')
    .then(JSON.parse)
    .catch(() => null)
  // Internal build file; never publish it.
  await rm(path.join(DIST_DIR, '.vite'), { recursive: true, force: true })
  const alreadyLoaded = new Set(
    [...template.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map(match => match[1])
  )
  const mpPreloads = routePreloads(manifest, 'MPDetail', alreadyLoaded)
  const statePreloads = routePreloads(manifest, 'StateDetail', alreadyLoaded)
  if (!manifest) console.warn('Warning: no Vite manifest; prerendered pages get no route preloads')

  // Start from a clean slate so pages of MPs no longer in the data are not left behind.
  await rm(path.join(DIST_DIR, 'mplads'), { recursive: true, force: true })

  let data = null
  try {
    data = await loadSeoData()
  } catch (error) {
    console.warn(`Warning: API data unavailable, prerendering fixed pages only: ${error.message}`)
  }

  // Fixed routes need no API data, so they are always written (they replace the SPA
  // rewrites in public/_redirects). "/" is dist/index.html itself and is written last,
  // since every other page is rendered from the original template.
  const fixedPages = staticPages()
  const mpsListExtra = data ? currentMpsByStateHtml(data) : ''
  let homeHtml = null
  let fixedWritten = 0
  for (const [route, page] of fixedPages) {
    const html = renderPage(
      template,
      page.seo,
      staticBody(page, route === '/mplads/mps' ? mpsListExtra : '')
    )
    if (route === '/') {
      homeHtml = html
      continue
    }
    const files = [route, ...(route === '/mplads' ? ['/mplads/dashboard'] : [])]
    for (const file of files) {
      const target = path.join(DIST_DIR, `${file.slice(1)}.html`)
      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, html, 'utf8')
      fixedWritten += 1
    }
  }
  if (homeHtml) await writeFile(templatePath, homeHtml, 'utf8')
  console.log(`Prerendered ${fixedWritten + (homeHtml ? 1 : 0)} fixed pages`)

  if (!data) return

  const mps = mpEntries(data)
  const states = stateEntries(data)
  const stateSlugs = new Map(states.map(({ slug, stateInfo }) => [stateInfo.state, slug]))
  const relatedFor = buildRelated(mps)

  // State pages list the MPs shown by the page's default "Both Houses" view:
  // current Lok Sabha + Rajya Sabha.
  const currentGroupKeys = new Set(
    [data.mpGroups[0]?.key, data.mpGroups.find(g => g.house === 'Rajya Sabha')?.key].filter(Boolean)
  )
  const mpsByState = new Map()
  for (const entry of mps) {
    if (!currentGroupKeys.has(entry.group.key)) continue
    const list = mpsByState.get(entry.mp.state) || []
    list.push(entry)
    mpsByState.set(entry.mp.state, list)
  }

  const pages = [
    ...mps.map(entry => ({
      file: path.join(DIST_DIR, 'mplads/mps', `${entry.slug}.html`),
      render: () =>
        renderPage(
          template,
          buildMpSeo(entry.mp, { slug: entry.slug, lsTerm: entry.group.lsTerm || undefined }),
          mpBody(entry.mp, entry.group, stateSlugs, relatedFor(entry)),
          {
            head: mpPreloads,
            bodyEnd: jsonScript(
              'prerender-data',
              mpPrerenderData(entry.mp, entry.group, entry.slug)
            ),
          }
        ),
    })),
    ...states.map(({ slug, stateInfo }) => ({
      file: path.join(DIST_DIR, 'mplads/states', `${slug}.html`),
      render: () =>
        renderPage(
          template,
          buildStateSeo(stateInfo, { slug, dateModified: data.lastSync || undefined }),
          stateBody(stateInfo, mpsByState.get(stateInfo.state) || []),
          { head: statePreloads }
        ),
    })),
  ]

  await mkdir(path.join(DIST_DIR, 'mplads/mps'), { recursive: true })
  await mkdir(path.join(DIST_DIR, 'mplads/states'), { recursive: true })

  let written = 0
  let failed = 0
  await runPool(pages, WRITE_CONCURRENCY, async page => {
    try {
      await writeFile(page.file, page.render(), 'utf8')
      written += 1
    } catch (error) {
      failed += 1
      if (failed <= 5) console.warn(`Warning: could not prerender ${page.file}: ${error.message}`)
    }
  })

  console.log(
    `Prerendered ${written} pages (${mps.length} MPs, ${states.length} states${
      failed ? `, ${failed} failed` : ''
    }) in ${((Date.now() - started) / 1000).toFixed(1)}s`
  )
}

run().catch(error => {
  // Prerendering is an enhancement: never block a deploy because of it.
  console.warn(`Warning: prerender aborted: ${error?.stack || error}`)
})
