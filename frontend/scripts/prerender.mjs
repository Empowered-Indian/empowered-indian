// Post-build prerender of MP and state detail pages for crawlers and link previews.
//
// For every MP / state it copies dist/index.html to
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
} from '../src/utils/seoContent.js'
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
  let html = template
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, '', '<title>')
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    [
      `<title>${escapeHtml(seo.title)}</title>`,
      `<meta name="description" content="${escapeHtml(seo.description)}" />`,
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
      `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    ].join('\n    '),
    'meta description'
  )
  html = metaContent(html, 'property', 'og:type', seo.type || 'website')
  html = metaContent(html, 'property', 'og:title', seo.title)
  html = metaContent(html, 'property', 'og:description', seo.description)
  html = metaContent(html, 'name', 'twitter:title', seo.title)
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

const mpBody = (mp, group, stateSlugs) => {
  const f = mpFacts(mp, { lsTerm: group.lsTerm })
  const stateSlug = stateSlugs.get(f.state)
  const links = [
    stateSlug
      ? `<a href="/mplads/states/${escapeHtml(stateSlug)}">MPLADS in ${escapeHtml(f.state)}</a>`
      : null,
    '<a href="/mplads/mps">All MPs</a>',
    '<a href="/mplads/states">All states</a>',
  ].filter(Boolean)

  return shell(
    '<a href="/mplads">MPLADS</a> / <a href="/mplads/mps">MPs</a>',
    `          <h1>${escapeHtml(f.name)}</h1>
          <p>How much has ${escapeHtml(f.name)} spent from the MP fund (MPLADS)? ${escapeHtml(f.name)} is the ${escapeHtml(f.house)} MP ${escapeHtml(f.isRajyaSabha ? `from ${f.state}` : `for ${f.constituency}, ${f.state}`)}.</p>
          <dl class="initial-page-shell__stats">
            ${stat('Constituency', f.isRajyaSabha ? f.state : f.constituency)}
            ${stat('State', f.state)}
            ${stat('Funds allocated', formatInrWords(f.allocated))}
            ${stat('Funds spent', formatInrWords(f.spent))}
            ${stat('Recommended for works', formatInrWords(f.recommendedAmount))}
            ${stat('Works completed', `${formatCount(f.completed)} of ${formatCount(f.recommended)}`)}
          </dl>
          <p class="initial-page-shell__links">${links.join(' · ')}</p>`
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

  let data
  try {
    data = await loadSeoData()
  } catch (error) {
    console.warn(`Warning: skipping prerender, API data unavailable: ${error.message}`)
    return
  }

  const mps = mpEntries(data)
  const states = stateEntries(data)
  const stateSlugs = new Map(states.map(({ slug, stateInfo }) => [stateInfo.state, slug]))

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
    ...mps.map(({ slug, mp, group }) => ({
      file: path.join(DIST_DIR, 'mplads/mps', `${slug}.html`),
      render: () =>
        renderPage(
          template,
          buildMpSeo(mp, { slug, lsTerm: group.lsTerm || undefined }),
          mpBody(mp, group, stateSlugs),
          {
            head: mpPreloads,
            bodyEnd: jsonScript('prerender-data', mpPrerenderData(mp, group, slug)),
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
