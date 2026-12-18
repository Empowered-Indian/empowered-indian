import { describe, expect, it } from 'vitest'
import { GUIDES, parseInlineLinks } from '../content/guides.js'
import { STATE_NAMES, buildStaticPageSeo, staticPages, stateLinks } from './sitePages.js'

describe('fixed page metadata', () => {
  it('gives every fixed route its own title, description and path', () => {
    const titles = new Set()
    for (const [route, page] of staticPages()) {
      expect(page.seo.path).toBe(route)
      expect(page.seo.title.length).toBeGreaterThan(5)
      expect(page.seo.description.length).toBeGreaterThan(40)
      expect(page.heading).toBeTruthy()
      titles.add(page.seo.title)
    }
    expect(titles.size).toBe(staticPages().length)
  })

  it('keeps the search page out of the index', () => {
    expect(buildStaticPageSeo('/mplads/search').noindex).toBe(true)
    expect(buildStaticPageSeo('/mplads').noindex).toBeFalsy()
  })

  it('links every state with the slug the state pages use', () => {
    const links = stateLinks()
    expect(links).toHaveLength(STATE_NAMES.length)
    expect(links.map(link => link.path)).toContain('/mplads/states/jammu-and-kashmir')
    expect(links.find(link => link.path.endsWith('/jammu-and-kashmir'))?.label).toBe(
      'Jammu and Kashmir'
    )
  })
})

describe('guides', () => {
  it('only link to internal routes that exist or to official sites', () => {
    const internal = new Set(staticPages().map(([route]) => route))
    for (const guide of GUIDES) {
      const texts = [
        ...guide.sections.flatMap(section =>
          section.blocks.flatMap(block => ('ul' in block ? block.ul : [block.p]))
        ),
        ...guide.faqs.map(faq => faq.a),
      ]
      for (const text of texts) {
        for (const part of parseInlineLinks(text)) {
          if (!('href' in part)) continue
          if (part.href.startsWith('/')) expect(internal).toContain(part.href)
          else expect(part.href).toMatch(/^https:\/\/[a-z.]*gov\.in$/)
        }
      }
    }
  })

  it('parses inline links', () => {
    expect(parseInlineLinks('See [All MPs](/mplads/mps) now.')).toEqual([
      { text: 'See ' },
      { label: 'All MPs', href: '/mplads/mps' },
      { text: ' now.' },
    ])
  })
})
