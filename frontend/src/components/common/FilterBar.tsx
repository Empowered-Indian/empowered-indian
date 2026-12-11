import * as React from 'react'

import { cn } from '@/lib/utils'

// Toolbar layout used above every list: one row of equal-height (40px)
// controls that wraps on small screens. Search goes first and grows; actions
// go last via <FilterBarActions>, pushed to the right.
export const FilterBar = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div role="toolbar" className={cn('flex flex-wrap items-end gap-3', className)} {...props} />
)

type FilterFieldProps = React.ComponentProps<'div'> & {
  label: string
  htmlFor?: string
  /** Visually hide the label but keep it for screen readers. */
  hideLabel?: boolean
  grow?: boolean
}

export const FilterField = ({
  label,
  htmlFor,
  hideLabel,
  grow,
  className,
  children,
  ...props
}: FilterFieldProps) => (
  <div
    className={cn(
      'flex min-w-0 flex-col gap-1.5',
      grow ? 'min-w-[220px] flex-1 basis-full sm:basis-[280px]' : 'w-full sm:w-auto',
      className
    )}
    {...props}
  >
    <label
      htmlFor={htmlFor}
      className={cn('text-xs font-medium text-muted-foreground', hideLabel && 'sr-only')}
    >
      {label}
    </label>
    {children}
  </div>
)

export const FilterBarActions = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn('flex w-full items-center gap-2 sm:ml-auto sm:w-auto', className)}
    {...props}
  />
)
