import * as React from 'react'

import { cn } from '@/lib/utils'

type SectionProps = Omit<React.ComponentProps<'section'>, 'title'> & {
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Render inside a bordered card (default) or flat on the page. */
  card?: boolean
}

// A titled block of a page. One surface only: never nest a carded Section
// inside another card.
export const Section = ({
  title,
  description,
  actions,
  card = true,
  className,
  children,
  ...props
}: SectionProps) => (
  <section
    className={cn(card && 'rounded-xl border bg-card p-4 sm:p-5', 'min-w-0', className)}
    {...props}
  >
    {(title || actions) && (
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {title && <h2 className="font-sans text-base font-semibold">{title}</h2>}
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    {children}
  </section>
)

export default Section
