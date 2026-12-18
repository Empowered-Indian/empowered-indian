import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import cloudflareHeaders from '../../public/_headers?raw'
import cloudflareRedirects from '../../public/_redirects?raw'
import viteConfig from '../../vite.config.js?raw'
import { staticPages } from './sitePages.js'

describe('performance shell configuration', () => {
  it('serves a visible first-paint shell for home and MPLADS routes', () => {
    expect(indexHtml).toContain("dataset.initialRoute = location.pathname.startsWith('/mplads')")
    expect(indexHtml).toContain('Empowered Indian')
    expect(indexHtml).toContain('MPLADS Dashboard')
    expect(indexHtml).toContain('Overview of Member of Parliament Local Area Development Scheme')
  })

  it('sets immutable Cloudflare Pages cache headers for hashed assets', () => {
    expect(cloudflareHeaders).toContain('/assets/*')
    expect(cloudflareHeaders).toContain('Cache-Control: public, max-age=31536000, immutable')
  })

  it('routes app deep links to the SPA shell and leaves unknown paths to 404.html', () => {
    expect(cloudflareRedirects).toContain('/robots.txt /robots.txt 200')
    for (const route of ['/login', '/verify-email', '/mplads/admin']) {
      expect(cloudflareRedirects).toContain(`${route} / 200`)
    }
    // Fixed routes are prerendered to dist/<route>.html; a rewrite would serve the home
    // page HTML in their place.
    for (const [route] of staticPages()) {
      if (route === '/') continue
      expect(cloudflareRedirects).not.toContain(`\n${route} / 200`)
    }
    expect(cloudflareRedirects).not.toContain('\n/mplads/dashboard / 200')
    // A rewrite to /index.html makes Cloudflare Pages answer 308 -> "/".
    expect(cloudflareRedirects).not.toMatch(/ \/index\.html 200/)
    // A catch-all would turn every unknown path into a 200 and hide 404.html.
    expect(cloudflareRedirects).not.toMatch(/^\/\* /m)
    // Prerendered MP/state files must win over any rewrite.
    expect(cloudflareRedirects).not.toContain('/mplads/mps/* ')
    expect(cloudflareRedirects).not.toContain('/mplads/states/* ')
  })

  it('keeps deferred chart bundles out of the initial route graph', () => {
    expect(viteConfig).toContain('hoistTransitiveImports: false')
    expect(viteConfig).toContain('return deps.filter')
    expect(viteConfig).toContain('(charts|pdf-vendor)')
  })
})
