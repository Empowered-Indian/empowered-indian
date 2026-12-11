import * as React from 'react'
import { CircleAlert, Inbox } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Loading, empty and error states with one look across the site.

export const Spinner = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      'inline-block h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-primary',
      className
    )}
  />
)

export const LoadingState = ({
  label = 'Loading…',
  className,
}: {
  label?: string
  className?: string
}) => (
  <div
    role="status"
    className={cn(
      'flex flex-col items-center justify-center gap-3 py-10 text-sm text-muted-foreground',
      className
    )}
  >
    <Spinner />
    <span>{label}</span>
  </div>
)

export const EmptyState = ({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  icon?: React.ReactNode
  className?: string
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-10 text-center',
      className
    )}
  >
    <span className="text-muted-foreground [&>svg]:h-6 [&>svg]:w-6">{icon ?? <Inbox />}</span>
    <p className="text-sm font-medium text-foreground">{title}</p>
    {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
)

export const ErrorState = ({
  title = 'Something went wrong',
  description = 'Please try again in a moment.',
  onRetry,
  className,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  onRetry?: () => void
  className?: string
}) => (
  <div
    role="alert"
    className={cn(
      'flex flex-col items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center',
      className
    )}
  >
    <CircleAlert className="h-6 w-6 text-destructive" aria-hidden="true" />
    <p className="text-sm font-medium text-foreground">{title}</p>
    {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
    {onRetry && (
      <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
)
