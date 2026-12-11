import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { cn } from '@/lib/utils'

type EntityHeaderProps = {
  /** The MP or state name (rendered as the page's one serif h1). */
  title: React.ReactNode
  /** Muted line under the name, e.g. "Thiruvananthapuram · Kerala". */
  subtitle?: React.ReactNode
  /** Small pills after the subtitle, e.g. <Badge>18th Lok Sabha</Badge>. */
  badges?: React.ReactNode
  /** Buttons on the right (stacked under the name on phones). */
  actions?: React.ReactNode
  /** Optional "Back to …" link shown above the name. */
  back?: { to: string; label: React.ReactNode }
  /** Use h2 instead of h1, e.g. when several entities sit on one page (Compare). */
  headingLevel?: 'h1' | 'h2'
  className?: string
  children?: React.ReactNode
}

// Compact summary header for an MP or a state: name, a muted line
// (constituency · state, or a description), badges, and actions on the right.
export const EntityHeader = ({
  title,
  subtitle,
  badges,
  actions,
  back,
  headingLevel = 'h1',
  className,
  children,
}: EntityHeaderProps) => {
  const Heading = headingLevel
  return (
    <header className={cn('mb-5 min-w-0', className)}>
      {back && (
        <Link
          to={back.to}
          className="-ml-1 mb-2 inline-flex min-h-8 items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <Heading
            className={cn(
              'font-display leading-tight [overflow-wrap:anywhere]',
              headingLevel === 'h1' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
            )}
          >
            {title}
          </Heading>
          {(subtitle || badges) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              {subtitle && <p className="text-[0.9375rem] text-muted-foreground">{subtitle}</p>}
              {badges}
            </div>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  )
}

export default EntityHeader
