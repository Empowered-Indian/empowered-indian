import * as React from 'react'

import { cn } from '@/lib/utils'

type PageHeaderProps = {
  title: React.ReactNode
  description?: React.ReactNode
  /** Small line above the title, e.g. "Lok Sabha · Kerala". */
  eyebrow?: React.ReactNode
  /** Buttons shown to the right of the title (stacked below on phones). */
  actions?: React.ReactNode
  /** Extra content beside the title, e.g. an info tooltip. */
  titleAddon?: React.ReactNode
  className?: string
  children?: React.ReactNode
}

// Standard page title block: serif h1, one-line description, actions on the right.
export const PageHeader = ({
  title,
  description,
  eyebrow,
  actions,
  titleAddon,
  className,
  children,
}: PageHeaderProps) => (
  <header className={cn('mb-5', className)}>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm text-muted-foreground">{eyebrow}</p>}
        <div className="flex items-center gap-2">
          <h1 className="text-2xl leading-tight sm:text-3xl">{title}</h1>
          {titleAddon}
        </div>
        {description && (
          <p className="mt-1 max-w-prose text-[0.9375rem] text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {children}
  </header>
)

export default PageHeader
