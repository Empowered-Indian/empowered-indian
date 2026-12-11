import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Search, User, MapPin, FileText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useFilters } from '../../../../contexts/FilterContext'
import { useAnalytics } from '../../../../hooks/useAnalytics'
import { useDebounce } from '../../../../hooks/useDebounce'
import { useSearchMPs } from '../../../../hooks/useApi'
import { sanitizeInput, sanitizeForSubmission } from '../../../../utils/inputSanitization'
import { buildMPSlugHuman, normalizeMPSlug } from '../../../../utils/slug'
import { SearchField } from '@/components/ui/search-field'
import { cn } from '@/lib/utils'

const MIN_QUERY_LENGTH = 2
const MAX_SUGGESTIONS = 8

const optionClass =
  'flex min-h-10 cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 data-[active]:bg-accent data-[active]:text-accent-foreground'

type SearchBarProps = {
  placeholder?: string
  /** Value to show initially (e.g. the ?q= of the results page). Re-syncs when it changes. */
  initialQuery?: string
  /** Accessible name for the input; defaults to the placeholder. */
  label?: string
  id?: string
}

const normalize = (str: unknown) => (str || '').toString().trim().toLowerCase().replace(/\s+/g, ' ')

// Site search with MP suggestions (ARIA combobox pattern). Typing only updates
// local state; the query is written to the global filters and the URL on submit.
const SearchBar = ({
  placeholder = 'Search MPs, constituencies or states',
  initialQuery,
  label,
  id,
}: SearchBarProps) => {
  const navigate = useNavigate()
  const { filters, updateFilter } = useFilters()
  const { trackSearch, trackEngagement } = useAnalytics()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState<string>(initialQuery ?? '')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const listId = useId()
  const optionId = (idx: number) => `${listId}-opt-${idx}`

  // Follow external changes to the initial value (e.g. back/forward on /mplads/search)
  useEffect(() => {
    if (initialQuery !== undefined) setQuery(initialQuery)
  }, [initialQuery])

  const debounced = useDebounce(query.trim(), 250)
  const { data, isLoading } = useSearchMPs(debounced)
  const rawSuggestions = Array.isArray(data?.data?.mps) ? data.data.mps : data?.data
  const suggestions: any[] = Array.isArray(rawSuggestions)
    ? rawSuggestions.slice(0, MAX_SUGGESTIONS)
    : []

  const hasQuery = query.trim().length >= MIN_QUERY_LENGTH
  const pending = hasQuery && (debounced !== query.trim() || isLoading)
  const showDropdown = open && hasQuery
  // Options = suggestions + a trailing "View all results" option
  const viewAllIndex = suggestions.length
  const optionCount = suggestions.length + 1

  const close = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const handleValueChange = (value: string) => {
    const clean = sanitizeInput(value)
    setQuery(clean)
    setOpen(clean.trim().length >= MIN_QUERY_LENGTH)
    setActiveIndex(-1)
    if (clean === '') inputRef.current?.focus()
  }

  const goToMP = (mp: any, source: string) => {
    const mpId = mp?._id || mp?.id
    if (!mpId) return false
    trackEngagement('mp_profile', mpId, source)
    const slug = normalizeMPSlug(buildMPSlugHuman(mp, { lsTerm: filters?.lsTerm }) || String(mpId))
    navigate(`/mplads/mps/${encodeURIComponent(slug)}`)
    close()
    return true
  }

  // An exact constituency match ("Wayanad" or "Wayanad, Kerala") opens that MP directly
  const tryNavigateDirectToMP = (value: string) => {
    const norm = normalize(value)
    if (!norm || suggestions.length === 0) return false
    const match = suggestions.find(s => {
      const constituency = normalize(s?.constituency)
      const state = normalize(s?.state)
      return [constituency, `${constituency}, ${state}`, `${constituency} ${state}`].includes(norm)
    })
    return match ? goToMP(match, 'direct_navigation') : false
  }

  const submit = () => {
    const value = sanitizeForSubmission(query)
    if (value.length === 0) return
    trackSearch(value, suggestions.length, 'search_submit')
    updateFilter('searchQuery', value)
    if (tryNavigateDirectToMP(value)) return
    navigate(`/mplads/search?q=${encodeURIComponent(value)}`)
    close()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!hasQuery) return
      if (!open) setOpen(true)
      setActiveIndex(prev => (prev < optionCount - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!showDropdown) return
      setActiveIndex(prev => (prev > 0 ? prev - 1 : optionCount - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (showDropdown && activeIndex >= 0 && activeIndex < suggestions.length) {
        goToMP(suggestions[activeIndex], 'suggestion_keyboard')
        return
      }
      submit()
    } else if (e.key === 'Escape') {
      if (showDropdown) {
        // Close the list first; don't let the browser also clear the field
        e.preventDefault()
        close()
      }
    }
  }

  const activeDescendant =
    showDropdown && activeIndex >= 0 && activeIndex < optionCount
      ? optionId(activeIndex)
      : undefined

  return (
    <div className="relative w-full">
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault()
          submit()
        }}
      >
        <SearchField
          ref={inputRef}
          id={id}
          value={query}
          onValueChange={handleValueChange}
          placeholder={placeholder}
          label={label}
          busy={pending && open}
          role="combobox"
          autoComplete="off"
          maxLength={100}
          enterKeyHint="search"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={activeDescendant}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(query.trim().length >= MIN_QUERY_LENGTH)}
          onBlur={close}
        />
      </form>

      {showDropdown && (
        <ul
          id={listId}
          className="absolute inset-x-0 top-[calc(100%+4px)] z-50 max-h-[min(360px,60vh)] list-none overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-[0_8px_24px_rgb(15_23_42/0.08)]"
          role="listbox"
          aria-label="Suggestions"
        >
          {pending && suggestions.length === 0 ? (
            <li className="px-2 py-2.5 text-sm text-muted-foreground" role="presentation">
              Searching…
            </li>
          ) : suggestions.length === 0 ? (
            <li className="px-2 py-2.5 text-sm text-muted-foreground" role="presentation">
              No matching MPs
            </li>
          ) : (
            suggestions.map((s, idx) => (
              <li
                key={`${s._id || s.id || idx}`}
                id={optionId(idx)}
                role="option"
                aria-selected={idx === activeIndex}
                className={optionClass}
                data-active={idx === activeIndex || undefined}
                onMouseDown={e => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => goToMP(s, 'suggestion_click')}
              >
                <span className="inline-flex shrink-0 text-muted-foreground" aria-hidden="true">
                  {s?.type === 'constituency' ? (
                    <MapPin className="h-4 w-4" />
                  ) : s?.type === 'project' ? (
                    <FileText className="h-4 w-4" />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm leading-5">
                    {s?.name || s?.mpName || 'Unnamed'}
                  </span>
                  {(s?.constituency || s?.house) && (
                    <span className="truncate text-xs leading-4 text-muted-foreground">
                      {[s?.constituency, s?.state].filter(Boolean).join(', ')}
                      {s?.house ? ` · ${s.house}` : ''}
                    </span>
                  )}
                </span>
              </li>
            ))
          )}
          <li
            id={optionId(viewAllIndex)}
            role="option"
            aria-selected={activeIndex === viewAllIndex}
            className={cn(optionClass, 'mt-1 rounded-t-none border-t font-medium text-primary')}
            data-active={activeIndex === viewAllIndex || undefined}
            onMouseDown={e => e.preventDefault()}
            onMouseEnter={() => setActiveIndex(viewAllIndex)}
            onClick={submit}
          >
            <span className="inline-flex shrink-0 text-muted-foreground" aria-hidden="true">
              <Search className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm leading-5">
                View all results for “{query.trim()}”
              </span>
            </span>
          </li>
        </ul>
      )}
    </div>
  )
}

export default SearchBar
