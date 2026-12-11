import type * as React from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Page-by-page navigation: "‹ Previous  Page 2 of 7  Next ›", optionally with
// first/last buttons and a "Showing 1–20 of 124" line.
export const Pagination = ({
  page,
  totalPages,
  onPageChange,
  showEnds = false,
  summary,
  className,
}: {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** Also show first / last page buttons. */
  showEnds?: boolean
  /** Text shown beside the controls, e.g. "Showing 1–20 of 124 projects". */
  summary?: React.ReactNode
  className?: string
}) => {
  if (totalPages <= 1) return null
  const atStart = page <= 1
  const atEnd = page >= totalPages
  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'mt-4 flex flex-col items-center gap-3 text-sm text-muted-foreground',
        summary && 'sm:flex-row sm:justify-between',
        className
      )}
    >
      {summary && <p className="num">{summary}</p>}
      <div className="flex items-center gap-2">
        {showEnds && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="px-2"
            disabled={atStart}
            onClick={() => onPageChange(1)}
            aria-label="First page"
          >
            <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={atStart}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>
        <span className="num mx-1 whitespace-nowrap" aria-live="polite">
          Page {page} of {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={atEnd}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
        {showEnds && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="px-2"
            disabled={atEnd}
            onClick={() => onPageChange(totalPages)}
            aria-label="Last page"
          >
            <ChevronsRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </nav>
  )
}

// "Showing 48 of 767 MPs" + "Load more" button.
export const LoadMore = ({
  shown,
  total,
  noun,
  onLoadMore,
  loading = false,
  canLoadMore,
  className,
}: {
  shown: number
  total: number
  noun: string
  onLoadMore: () => void
  loading?: boolean
  /** Defaults to shown < total. */
  canLoadMore?: boolean
  className?: string
}) => (
  <div className={cn('mt-5 flex flex-col items-center gap-2', className)}>
    <p className="num text-sm text-muted-foreground">
      Showing {shown.toLocaleString('en-IN')} of {total.toLocaleString('en-IN')} {noun}
    </p>
    {(canLoadMore ?? shown < total) && (
      <Button type="button" variant="outline" onClick={onLoadMore} disabled={loading}>
        {loading ? 'Loading…' : 'Load more'}
      </Button>
    )}
  </div>
)
