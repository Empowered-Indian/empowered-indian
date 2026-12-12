import { describe, expect, it } from 'vitest'

// The site is styled with Tailwind and shared components. Page stylesheets
// applied site-wide and broke other pages, so only the global base file may
// exist, and only one icon set is used.

const stylesheets = Object.keys(import.meta.glob('../**/*.css'))

const sources = import.meta.glob<string>(['../**/*.{ts,tsx,js,jsx}', '!../**/*.test.*'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('styling guard', () => {
  it('has no stylesheets other than index.css', () => {
    expect(stylesheets).toEqual(['../index.css'])
  })

  it('imports index.css only from main.tsx', () => {
    const importers = Object.entries(sources)
      .filter(([, code]) => /import\s+['"][^'"]+\.css['"]/.test(code))
      .map(([file]) => file)
    expect(importers).toEqual(['../main.tsx'])
  })

  it('uses Tailwind classes, not fixed inline styles', () => {
    // Inline styles are only for values computed at runtime (bar widths, chart heights).
    // PDF documents (react-pdf) can only be styled inline.
    const fixed =
      /\b(color|margin\w*|padding\w*|font\w*|display|zIndex|border\w*|textAlign|gap|flex\w*|alignItems|justifyContent|overflow)\s*:\s*['"\d]/
    const offenders = Object.entries(sources)
      .filter(([file]) => !file.includes('/pdf/'))
      .flatMap(([file, code]) =>
        [...code.matchAll(/style=\{\{([\s\S]*?)\}\}/g)]
          .filter(([, body]) => fixed.test(body))
          .map(([match]) => `${file}: ${match.replace(/\s+/g, ' ').slice(0, 80)}`)
      )
    expect(offenders).toEqual([])
  })

  it('uses lucide-react for icons, not react-icons', () => {
    const offenders = Object.entries(sources)
      .filter(([, code]) => code.includes("from 'react-icons"))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })
})
