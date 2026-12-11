import * as React from 'react'
import { Search, X } from 'lucide-react'

import { cn } from '@/lib/utils'

type SearchFieldProps = Omit<React.ComponentProps<'input'>, 'type' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
  /** Accessible name; defaults to the placeholder. */
  label?: string
  /** Shows a spinner in place of the clear button while results load. */
  busy?: boolean
  containerClassName?: string
}

// One search input for the whole site: the icon sits inside the field's own
// border (12px inset, 16px icon, so text starts at 36px) and the field is the
// only bordered element, so there is never a box inside a box.
const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  (
    { value, onValueChange, label, busy, className, containerClassName, placeholder, ...props },
    ref
  ) => (
    <div className={cn('relative w-full', containerClassName)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={e => onValueChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background py-2 pl-9 pr-9 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden',
          className
        )}
        {...props}
      />
      {busy ? (
        <span
          role="status"
          aria-label="Searching"
          className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-muted border-t-primary"
        />
      ) : (
        value && (
          <button
            type="button"
            onClick={() => onValueChange('')}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )
      )}
    </div>
  )
)
SearchField.displayName = 'SearchField'

export { SearchField }
