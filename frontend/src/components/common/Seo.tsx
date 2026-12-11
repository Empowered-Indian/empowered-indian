import { useEffect } from 'react'
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_IMAGE,
  DEFAULT_OG_DESCRIPTION,
  DEFAULT_TITLE,
  canonicalUrl,
  withSiteName,
} from '../../utils/seoContent.js'

type JsonLd = Record<string, unknown>

export type SeoProps = {
  /** Page title. " | Empowered Indian" is appended unless it already names the site. */
  title?: string
  description?: string
  /** Route path such as "/mplads/states/bihar". Canonical/og:url = https://empoweredindian.in + path. */
  path?: string
  /** Absolute URL or site-relative path of the share image. Defaults to /og-image.jpg. */
  image?: string
  /** Adds <meta name="robots" content="noindex, follow"> (404s, private and utility pages). */
  noindex?: boolean
  /** One JSON-LD object or an array of them; each becomes a <script type="application/ld+json">. */
  jsonLd?: JsonLd | JsonLd[]
  /** og:type, default "website". */
  type?: string
}

/*
 * Why not React 19's built-in <title>/<meta> hoisting: index.html (and every prerendered
 * page) already contains these tags, and React appends hoisted tags instead of replacing
 * existing ones, which would leave two <title>s / two canonicals in the head. Seo updates
 * the existing tags in place and puts the site defaults back when the page unmounts, so
 * routes that do not render <Seo /> never inherit a previous page's canonical or title.
 */

const MANAGED_ATTR = 'data-seo'
const JSON_LD_SELECTOR = `script[type="application/ld+json"][${MANAGED_ATTR}="page"]`

type TagSpec = { selector: string; create: () => HTMLElement; attr: 'content' | 'href' }

const metaName = (name: string): TagSpec => ({
  selector: `meta[name="${name}"]`,
  create: () => {
    const el = document.createElement('meta')
    el.setAttribute('name', name)
    return el
  },
  attr: 'content',
})

const metaProperty = (property: string): TagSpec => ({
  selector: `meta[property="${property}"]`,
  create: () => {
    const el = document.createElement('meta')
    el.setAttribute('property', property)
    return el
  },
  attr: 'content',
})

const TAGS = {
  description: metaName('description'),
  robots: metaName('robots'),
  canonical: {
    selector: 'link[rel="canonical"]',
    create: () => {
      const el = document.createElement('link')
      el.setAttribute('rel', 'canonical')
      return el
    },
    attr: 'href',
  } as TagSpec,
  ogTitle: metaProperty('og:title'),
  ogDescription: metaProperty('og:description'),
  ogUrl: metaProperty('og:url'),
  ogImage: metaProperty('og:image'),
  ogType: metaProperty('og:type'),
  twitterTitle: metaName('twitter:title'),
  twitterDescription: metaName('twitter:description'),
  twitterImage: metaName('twitter:image'),
} satisfies Record<string, TagSpec>

type TagKey = keyof typeof TAGS

/** Site-wide defaults, mirroring index.html. `null` means "tag absent". */
const DEFAULTS: Record<TagKey, string | null> = {
  description: DEFAULT_DESCRIPTION,
  robots: null,
  canonical: null,
  ogTitle: DEFAULT_TITLE,
  ogDescription: DEFAULT_OG_DESCRIPTION,
  ogUrl: null,
  ogImage: DEFAULT_IMAGE,
  ogType: 'website',
  twitterTitle: DEFAULT_TITLE,
  twitterDescription: DEFAULT_OG_DESCRIPTION,
  twitterImage: DEFAULT_IMAGE,
}

const setTag = (key: TagKey, value: string | null) => {
  const spec = TAGS[key]
  const existing = document.head.querySelectorAll<HTMLElement>(spec.selector)
  if (value === null) {
    existing.forEach(el => el.remove())
    return
  }
  // Keep exactly one tag per key.
  existing.forEach((el, index) => index > 0 && el.remove())
  const el = existing[0] || document.head.appendChild(spec.create())
  el.setAttribute(spec.attr, value)
}

const setJsonLd = (items: JsonLd[]) => {
  document.head.querySelectorAll(JSON_LD_SELECTOR).forEach(el => el.remove())
  items.forEach(item => {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute(MANAGED_ATTR, 'page')
    script.textContent = JSON.stringify(item)
    document.head.appendChild(script)
  })
}

const absoluteImage = (image?: string) => {
  if (!image) return DEFAULT_IMAGE
  if (/^https?:\/\//i.test(image)) return image
  return canonicalUrl(image)
}

const resetToDefaults = () => {
  document.title = DEFAULT_TITLE
  ;(Object.keys(DEFAULTS) as TagKey[]).forEach(key => setTag(key, DEFAULTS[key]))
  setJsonLd([])
}

const Seo = ({ title, description, path, image, noindex = false, jsonLd, type }: SeoProps) => {
  const fullTitle = withSiteName(title)
  const desc = description || DEFAULT_DESCRIPTION
  const canonical = path ? canonicalUrl(path) : null
  const img = absoluteImage(image)
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    document.title = fullTitle
    setTag('description', desc)
    setTag('robots', noindex ? 'noindex, follow' : null)
    // A noindex page must not point search engines at a canonical URL.
    setTag('canonical', noindex ? null : canonical)
    setTag('ogUrl', noindex ? null : canonical)
    setTag('ogTitle', fullTitle)
    setTag('ogDescription', desc)
    setTag('ogImage', img)
    setTag('ogType', type || 'website')
    setTag('twitterTitle', fullTitle)
    setTag('twitterDescription', desc)
    setTag('twitterImage', img)
    setJsonLd(jsonLdKey ? [].concat(JSON.parse(jsonLdKey)) : [])
  }, [fullTitle, desc, canonical, img, noindex, type, jsonLdKey])

  // Restore site defaults only when the page goes away (not between prop updates).
  useEffect(() => resetToDefaults, [])

  return null
}

export default Seo
