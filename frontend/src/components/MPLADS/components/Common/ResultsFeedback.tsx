import { Search, Filter, RefreshCw, X } from 'lucide-react'
import { FilterLoadingState } from './LoadingState'
import { Button } from '@/components/ui/button'

const ResultsFeedback = ({
  isLoading = false,
  hasResults = true,
  totalResults = 0,
  searchQuery = '',
  activeFilters = [],
  onClearSearch = null,
  onClearFilters = null,
  onRetry = null,
  resultType = 'items',
  showLoadingInline = true,
}) => {
  const activeFilterCount = activeFilters.length
  const hasSearch = Boolean(searchQuery)
  const hasFilters = activeFilterCount > 0

  // Loading state
  if (isLoading && showLoadingInline) {
    return (
      <div className="my-3 flex items-center justify-center rounded-xl border bg-card px-3 py-2 text-sm sm:my-4 sm:px-4 sm:py-3">
        <FilterLoadingState
          filtersCount={activeFilterCount}
          message={hasSearch ? `Searching for "${searchQuery}"...` : 'Loading...'}
        />
      </div>
    )
  }

  // No results state
  if (!hasResults && !isLoading) {
    return (
      <div className="my-3 rounded-xl border bg-card px-4 py-6 text-center text-sm sm:my-4 sm:px-6 sm:py-8">
        <Search className="mx-auto mb-3 h-6 w-6 text-muted-foreground" aria-hidden="true" />

        <h3 className="font-sans mb-2 text-base font-semibold sm:text-lg">No {resultType} found</h3>

        <div className="mb-5 leading-normal text-muted-foreground">
          {hasSearch && hasFilters ? (
            <>
              No {resultType} match your search for <strong>"{searchQuery}"</strong> with current
              filters.
            </>
          ) : hasSearch ? (
            <>
              No {resultType} match your search for <strong>"{searchQuery}"</strong>.
            </>
          ) : hasFilters ? (
            <>No {resultType} match your current filter criteria.</>
          ) : (
            <>No {resultType} available at this time.</>
          )}
        </div>

        <div className="mx-auto mb-5 max-w-[300px] text-left">
          <p className="mb-2 font-medium text-muted-foreground">Try:</p>
          <ul className="m-0 list-disc space-y-1 pl-5 text-muted-foreground marker:text-primary">
            {hasSearch && <li>Using different search terms</li>}
            {hasFilters && <li>Removing some filters</li>}
            <li>Checking your spelling</li>
            <li>Using more general terms</li>
          </ul>
        </div>

        <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          {hasSearch && onClearSearch && (
            <Button
              variant="outline"
              className="justify-center"
              onClick={onClearSearch}
              aria-label="Clear search"
            >
              <X aria-hidden="true" />
              Clear Search
            </Button>
          )}

          {hasFilters && onClearFilters && (
            <Button
              variant="outline"
              className="justify-center"
              onClick={onClearFilters}
              aria-label="Clear all filters"
            >
              <Filter aria-hidden="true" />
              Clear Filters
            </Button>
          )}

          {onRetry && (
            <Button
              variant="default"
              className="justify-center"
              onClick={onRetry}
              aria-label="Retry loading"
            >
              <RefreshCw aria-hidden="true" />
              Try Again
            </Button>
          )}
        </div>
      </div>
    )
  }

  // Results found state
  if (hasResults && !isLoading) {
    return (
      <div className="my-3 flex flex-col items-start justify-between gap-3 rounded-xl border bg-card px-3 py-2 text-sm sm:my-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="num font-semibold text-foreground">
            {totalResults.toLocaleString()} {resultType}
            {hasSearch || hasFilters ? ' found' : ' available'}
          </span>

          {(hasSearch || hasFilters) && (
            <div className="flex flex-wrap items-center gap-1 text-muted-foreground">
              {hasSearch && (
                <span>
                  for "<strong className="text-primary">{searchQuery}</strong>"
                </span>
              )}

              {hasFilters && (
                <span className="font-medium">
                  with {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
          )}
        </div>

        {(hasSearch || hasFilters) && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {hasSearch && onClearSearch && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-muted-foreground"
                onClick={onClearSearch}
                aria-label="Clear search"
                title="Clear search"
              >
                <X aria-hidden="true" />
              </Button>
            )}

            {hasFilters && onClearFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-muted-foreground"
                onClick={onClearFilters}
                aria-label="Clear filters"
                title="Clear all filters"
              >
                Clear Filters
              </Button>
            )}
          </div>
        )}
      </div>
    )
  }

  return null
}

export default ResultsFeedback
