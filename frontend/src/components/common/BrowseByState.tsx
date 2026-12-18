import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { GUIDES } from '../../content/guides.js'
import { stateLinks } from '../../utils/sitePages.js'

const STATES = stateLinks()

const LINK = 'text-sm font-medium text-primary no-underline hover:underline'

type BrowseByStateProps = {
  className?: string
  /** Heading level-2 text. */
  title?: string
}

/**
 * Plain links to every state page and the MPLADS guides. Static (no API call), so the
 * links are in the page as soon as it renders and search engines can follow them.
 */
const BrowseByState = ({ className, title = 'MPLADS spending by state' }: BrowseByStateProps) => (
  <section className={cn('rounded-xl border bg-card p-4 sm:p-5', className)}>
    <h2 className="font-sans text-base font-semibold">{title}</h2>
    <p className="mt-1 text-sm text-muted-foreground">
      Pick a state to see how much each of its MPs got, spent and completed.
    </p>
    <ul className="mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-1.5 p-0 sm:grid-cols-3 lg:grid-cols-4">
      {STATES.map(state => (
        <li key={state.path} className="min-w-0">
          <Link to={state.path} className={LINK}>
            {state.label}
          </Link>
        </li>
      ))}
    </ul>
    <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3">
      <Link to="/mplads/mps" className={LINK}>
        All MPs
      </Link>
      <Link to="/mplads/track-area" className={LINK}>
        Projects in your area
      </Link>
      {GUIDES.map(guide => (
        <Link key={guide.path} to={guide.path} className={LINK}>
          {guide.linkLabel}
        </Link>
      ))}
    </p>
  </section>
)

export default BrowseByState
