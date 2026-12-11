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

  it('uses lucide-react for icons, not react-icons', () => {
    const offenders = Object.entries(sources)
      .filter(([, code]) => code.includes("from 'react-icons"))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })
})
