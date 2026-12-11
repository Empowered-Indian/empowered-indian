// Build-time data loading shared by generate-sitemap.mjs and prerender.mjs.
//
// Runs on Cloudflare Pages during `pnpm build`, so every network call is bounded by a
// timeout and callers must treat a rejected promise as "API unavailable" and degrade
// gracefully (keep committed sitemaps / skip prerendering) instead of failing the build.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildStateSlug } from '../../src/utils/seoContent.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const FRONTEND_DIR = path.resolve(__dirname, '../..')
const CACHE_FILE = path.join(FRONTEND_DIR, 'node_modules/.cache/empowered-indian-seo/data.json')
// generate-sitemap and prerender run in the same build a minute or so apart.
const CACHE_MAX_AGE_MS = Number(process.env.SEO_DATA_CACHE_MAX_AGE_MS || 30 * 60 * 1000)

const DEFAULT_SITE_URL = 'https://empoweredindian.in'
const DEFAULT_API_BASE_URL = 'https://api.empoweredindian.in/api'
const FETCH_TIMEOUT_MS = Number(
  process.env.SEO_FETCH_TIMEOUT_MS || process.env.SITEMAP_FETCH_TIMEOUT_MS || 20000
)
const FETCH_ATTEMPTS = Math.max(1, Number(process.env.SEO_FETCH_ATTEMPTS || 2))
const MP_PAGE_LIMIT = Number(process.env.SITEMAP_MP_PAGE_LIMIT || 1000)
const MAX_MP_PAGES = Number(process.env.SITEMAP_MAX_MP_PAGES || 20)
export const CURRENT_LOK_SABHA_TERM = Number(process.env.SITEMAP_CURRENT_LOK_SABHA_TERM || 18)
export const PREVIOUS_LOK_SABHA_TERM = Number(process.env.SITEMAP_PREVIOUS_LOK_SABHA_TERM || 17)

const stripDiacritics = (str = '') => str.normalize('NFKD').replace(/[̀-ͯ]/g, '')

const ordinal = n => {
  const num = Number(n)
  if (!Number.isFinite(num)) return ''
  const s = ['th', 'st', 'nd', 'rd']
  const v = num % 100
  return num + (s[(v - 20) % 10] || s[v] || s[0])
}

// Mirrors src/utils/slug.ts (slugify / normalizeMPSlug / buildMPSlugHuman).
const slugify = (str = '') => {
  const s = stripDiacritics(String(str).toLowerCase())
  return s
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}

const normalizeMPSlug = (slug = '') => {
  if (!slug) return ''
  const s = slugify(String(slug))
  if (!s) return s

  const parts = s.split('-').filter(Boolean)
  const base = []
  let foundRajyaSabha = false
  let foundGenericLokSabha = false
  let foundOrdinalLokSabha = null
  const isOrdinal = tok => /^(\d+)(st|nd|rd|th)$/.test(tok)

  for (let i = 0; i < parts.length; ) {
    const tok = parts[i]

    if (isOrdinal(tok) && parts[i + 1] === 'lok' && parts[i + 2] === 'sabha') {
      foundOrdinalLokSabha = `${tok}-lok-sabha`
      i += 3
      continue
    }

    if (tok === 'lok' && parts[i + 1] === 'sabha') {
      foundGenericLokSabha = true
      i += 2
      continue
    }

    if (tok === 'rajya' && parts[i + 1] === 'sabha') {
      foundRajyaSabha = true
      i += 2
      continue
    }

    base.push(tok)
    i += 1
  }

  let normalized = base.join('-')
  let suffix = ''
  if (foundOrdinalLokSabha) suffix = foundOrdinalLokSabha
  else if (foundGenericLokSabha) suffix = 'lok-sabha'
  else if (foundRajyaSabha) suffix = 'rajya-sabha'

  if (suffix) normalized = [normalized, suffix].filter(Boolean).join('-')
  return normalized
}

export const buildMPSlugHuman = (mp, opts = {}) => {
  if (!mp) return ''
  const { lsTerm, includeHouse = true, includeTerm = true } = opts
  const parts = [mp.name || mp.mpName, mp.constituency, mp.state].filter(Boolean).map(slugify)
  const house = String(mp.house || '').toLowerCase()

  if (includeHouse && house) {
    if (house.includes('lok')) {
      if (includeTerm && (lsTerm || mp.lsTerm || mp.ls_term)) {
        parts.push(slugify(`${ordinal(lsTerm || mp.lsTerm || mp.ls_term)} lok sabha`))
      } else {
        parts.push('lok-sabha')
      }
    } else if (house.includes('rajya')) {
      parts.push('rajya-sabha')
    }
  }

  return normalizeMPSlug(parts.filter(Boolean).join('-'))
}

export { buildStateSlug }

const normalizeOrigin = value => {
  const raw = String(value || DEFAULT_SITE_URL)
    .trim()
    .replace(/\/+$/, '')
  return raw || DEFAULT_SITE_URL
}

const normalizeApiBaseUrl = value => {
  const raw = String(value || '')
    .trim()
    .replace(/\/+$/, '')
  // Relative URLs ("/api") only work in the browser; at build time use the public API.
  if (!raw || !/^https?:\/\//.test(raw) || raw.includes('your-production-domain.com')) {
    return DEFAULT_API_BASE_URL
  }
  return raw
}

export const SITE_URL = normalizeOrigin(
  process.env.SITEMAP_SITE_URL || process.env.SITE_URL || process.env.VITE_SITE_URL
)

export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.SITEMAP_API_URL ||
    process.env.API_URL ||
    process.env.VITE_API_URL_PRODUCTION ||
    process.env.VITE_API_URL
)

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export const fetchJson = async pathWithQuery => {
  const url = `${API_BASE_URL}${pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`}`
  let lastError
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      return await res.json()
    } catch (error) {
      lastError =
        error?.name === 'AbortError' ? new Error(`timed out after ${FETCH_TIMEOUT_MS}ms`) : error
      if (attempt < FETCH_ATTEMPTS) await sleep(1000 * attempt)
    } finally {
      clearTimeout(timeout)
    }
  }
  throw new Error(`GET ${url} failed: ${lastError?.message || lastError}`)
}

const buildQuery = params => {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  return search.toString()
}

const fetchAllMps = async params => {
  const mps = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages && page <= MAX_MP_PAGES) {
    const query = buildQuery({ page, limit: MP_PAGE_LIMIT, ...params })
    const payload = await fetchJson(`/summary/mps?${query}`)
    const pageMps = Array.isArray(payload?.data) ? payload.data : []
    mps.push(...pageMps)

    totalPages = Number(payload?.pagination?.totalPages || 1)
    page += 1
  }

  return mps
}

/**
 * The sync-info endpoint reports the last data sync as "M/D/YYYY" (see
 * upload-scripts/src/metadata-manager.js formatDateForFooter). Returns "YYYY-MM-DD" or null.
 */
export const parseSyncDate = value => {
  const match = String(value || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) return null
  const [, month, day, year] = match.map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getTime() > Date.now() + 24 * 60 * 60 * 1000
  ) {
    return null
  }
  return date.toISOString().slice(0, 10)
}

const fetchFresh = async () => {
  const [syncInfo, statesPayload, currentLokSabha, previousLokSabha, rajyaSabha] =
    await Promise.all([
      fetchJson('/metadata/sync-info').catch(error => {
        console.warn(`Warning: sync-info unavailable, omitting <lastmod>: ${error.message}`)
        return null
      }),
      // No house/ls_term filter = the state page's default "Both Houses" view.
      fetchJson('/summary/states?limit=200'),
      fetchAllMps({ house: 'Lok Sabha', ls_term: CURRENT_LOK_SABHA_TERM }),
      fetchAllMps({ house: 'Lok Sabha', ls_term: PREVIOUS_LOK_SABHA_TERM }),
      fetchAllMps({ house: 'Rajya Sabha' }),
    ])

  const states = (Array.isArray(statesPayload?.data) ? statesPayload.data : []).filter(
    item => item && item.state
  )
  if (!states.length || !currentLokSabha.length) {
    throw new Error('API returned no states or no current Lok Sabha MPs')
  }

  return {
    fetchedAt: new Date().toISOString(),
    apiBaseUrl: API_BASE_URL,
    lastSync: parseSyncDate(syncInfo?.data?.lastUpdated),
    states,
    mpGroups: [
      {
        key: `lok-sabha-${CURRENT_LOK_SABHA_TERM}`,
        house: 'Lok Sabha',
        lsTerm: CURRENT_LOK_SABHA_TERM,
        mps: currentLokSabha,
      },
      {
        key: `lok-sabha-${PREVIOUS_LOK_SABHA_TERM}`,
        house: 'Lok Sabha',
        lsTerm: PREVIOUS_LOK_SABHA_TERM,
        mps: previousLokSabha,
      },
      { key: 'rajya-sabha', house: 'Rajya Sabha', lsTerm: null, mps: rajyaSabha },
    ],
  }
}

const writeCache = async payload => {
  try {
    await mkdir(path.dirname(CACHE_FILE), { recursive: true })
    await writeFile(CACHE_FILE, JSON.stringify(payload), 'utf8')
  } catch (error) {
    console.warn(`Warning: could not cache SEO data: ${error.message}`)
  }
}

// Cached data, or a recorded failure, from earlier in the same build.
const readCache = async () => {
  try {
    const data = JSON.parse(await readFile(CACHE_FILE, 'utf8'))
    const age = Date.now() - new Date(data.fetchedAt || data.failedAt).getTime()
    if (data.apiBaseUrl === API_BASE_URL && age >= 0 && age < CACHE_MAX_AGE_MS) return data
  } catch {
    // no usable cache
  }
  return null
}

/**
 * Loads states, MPs (current + previous Lok Sabha, Rajya Sabha) and the last sync date.
 * With useCache, reuses data fetched earlier in the same build, and does not retry an API
 * that already failed a few minutes ago (so a hanging API only costs one timeout per
 * build). Rejects if the API is unavailable; callers decide how to degrade.
 */
export const loadSeoData = async ({ useCache = true } = {}) => {
  if (process.env.SITEMAP_DYNAMIC === 'false' || process.env.SEO_DYNAMIC === 'false') {
    throw new Error('dynamic SEO data disabled (SITEMAP_DYNAMIC/SEO_DYNAMIC=false)')
  }
  if (useCache) {
    const cached = await readCache()
    if (cached?.failedAt) {
      throw new Error(`API failed earlier in this build (${cached.error})`)
    }
    if (cached) {
      console.log(`Using SEO data fetched at ${cached.fetchedAt}`)
      return cached
    }
  }
  let data
  try {
    data = await fetchFresh()
  } catch (error) {
    await writeCache({
      failedAt: new Date().toISOString(),
      apiBaseUrl: API_BASE_URL,
      error: error.message,
    })
    throw error
  }
  await writeCache(data)
  return data
}

/** Unique, slugged MP routes in group order (current LS first, so it wins slug clashes). */
export const mpEntries = data => {
  const seen = new Set()
  const entries = []
  for (const group of data.mpGroups) {
    for (const mp of group.mps) {
      const slug = buildMPSlugHuman(mp, { lsTerm: group.lsTerm || undefined })
      if (!slug || seen.has(slug)) continue
      seen.add(slug)
      entries.push({ slug, mp, group })
    }
  }
  return entries
}

export const stateEntries = data => {
  const seen = new Set()
  return data.states
    .map(stateInfo => ({ slug: buildStateSlug(stateInfo.state), stateInfo }))
    .filter(({ slug }) => slug && !seen.has(slug) && seen.add(slug))
}
