import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import RelatedMPs from './RelatedMPs'

const mp = (id: string, mpName: string, constituency: string, totalExpenditure: number) => ({
  id,
  mpName,
  house: 'Lok Sabha',
  state: 'Kerala',
  constituency,
  totalExpenditure,
})

const render = (data: unknown[], props = {}) => {
  const client = new QueryClient()
  const params = { state: 'Kerala', house: 'Lok Sabha', ls_term: 18, limit: 200 }
  client.setQueryData(['summary', 'mps', 'related', params], { data })
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RelatedMPs mpId="a" state="Kerala" house="Lok Sabha" lsTerm={18} {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('RelatedMPs', () => {
  it('links the other MPs from the state, most spent first, without the current MP', () => {
    const html = render([
      mp('a', 'CURRENT MP', 'ALAPPUZHA', 5e7),
      mp('b', 'SHASHI THAROOR', 'THIRUVANANTHAPURAM', 2e7),
      mp('c', 'K. SUDHAKARAN(17th Lok Sabha)', 'KANNUR', 9e7),
    ])
    expect(html).toContain('Other Lok Sabha MPs from Kerala')
    expect(html).not.toContain('Current Mp')
    expect(html).toContain(
      'href="/mplads/mps/shashi-tharoor-thiruvananthapuram-kerala-18th-lok-sabha"'
    )
    expect(html.indexOf('K. Sudhakaran')).toBeLessThan(html.indexOf('Shashi Tharoor'))
    expect(html).not.toContain('(17th Lok Sabha)')
    expect(html).toContain('href="/mplads/states/kerala"')
  })

  it('renders nothing when the MP is the only one', () => {
    expect(render([mp('a', 'CURRENT MP', 'ALAPPUZHA', 5e7)])).toBe('')
  })
})
