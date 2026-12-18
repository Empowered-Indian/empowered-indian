import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { Section } from '@/components/common/page'
import { summaryAPI } from '../../../services/api'
import { CACHE_TIMES } from '../../../utils/constants/api'
import { buildMPSlugHuman, normalizeMPSlug } from '../../../utils/slug'
import { buildStateSlug, displayName, formatInrWords } from '../../../utils/seoContent.js'

const MAX_LISTED = 24
// Some 17th Lok Sabha names carry the term in the source data: "Name(17th Lok Sabha)".
const TERM_IN_NAME = /\s*\(\d+(?:st|nd|rd|th) Lok Sabha\)\s*$/i
const LINK = 'font-medium text-primary no-underline hover:underline'

type RelatedMPsProps = {
  mpId: string
  state: string
  house: string
  lsTerm?: number | null
}

/**
 * Other MPs from the same state and house (and Lok Sabha term), with links. Gives
 * readers somewhere to go next and gives search engines a path between MP pages.
 */
const RelatedMPs = ({ mpId, state, house, lsTerm }: RelatedMPsProps) => {
  const isLokSabha = /lok/i.test(house)
  const params = {
    state,
    house: isLokSabha ? 'Lok Sabha' : 'Rajya Sabha',
    ...(isLokSabha && lsTerm ? { ls_term: Number(lsTerm) } : {}),
    limit: 200,
  }
  const { data } = useQuery({
    queryKey: ['summary', 'mps', 'related', params],
    queryFn: () => summaryAPI.getMPSummary(params),
    staleTime: CACHE_TIMES.SUMMARY,
    enabled: Boolean(state),
  })

  const others = ((data as any)?.data || [])
    .filter((mp: any) => String(mp.id || mp._id) !== String(mpId))
    .sort((a: any, b: any) => (Number(b.totalExpenditure) || 0) - (Number(a.totalExpenditure) || 0))
  if (!others.length) return null

  const listed = others.slice(0, MAX_LISTED)
  const statePath = `/mplads/states/${buildStateSlug(state)}`

  return (
    <Section
      className="mt-6"
      title={`Other ${isLokSabha ? 'Lok Sabha' : 'Rajya Sabha'} MPs from ${state}`}
      description="MP fund spent so far, highest first."
    >
      <ul className="grid list-none gap-x-6 gap-y-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {listed.map((mp: any) => {
          const slug = normalizeMPSlug(
            buildMPSlugHuman(mp, { lsTerm: isLokSabha ? lsTerm || undefined : undefined })
          )
          return (
            <li key={mp.id || mp._id} className="min-w-0 text-sm">
              <Link to={`/mplads/mps/${encodeURIComponent(slug)}`} className={LINK}>
                {displayName(mp.mpName || mp.name).replace(TERM_IN_NAME, '')}
              </Link>
              <span className="text-muted-foreground">
                {isLokSabha && mp.constituency ? ` · ${displayName(mp.constituency)}` : ''} ·{' '}
                {formatInrWords(Number(mp.totalExpenditure) || 0)} spent
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm">
        <Link to={statePath} className={LINK}>
          {others.length > listed.length
            ? `All ${others.length + 1} MPs from ${state} →`
            : `MPLADS in ${state} →`}
        </Link>
      </p>
    </Section>
  )
}

export default RelatedMPs
