import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react'

type FilterContextType = {
  filters: Record<string, any>
  updateFilter: (key: string, value: any) => void
  updateMultipleFilters: (updates: Record<string, any>) => void
  resetFilters: () => void
  getActiveFilterCount: () => number
  getApiParams: () => Record<string, any>
}

const FilterContext = createContext<FilterContextType | null>(null)

const defaultFilters: Record<string, any> = {
  // Search filters
  searchQuery: '',
  searchType: 'all', // all, mp, constituency, project

  // Location filters
  state: '',
  district: '',
  constituency: '',

  // MP filters
  party: '',
  house: 'Both Houses', // Lok Sabha, Rajya Sabha, Both Houses
  lsTerm: 18, // 17 or 18; default 18 for LS

  // Financial filters
  minUtilization: 0,
  maxUtilization: 100,
  minAmount: 0,
  maxAmount: 0,

  // Work filters
  workStatus: '', // recommended, sanctioned, in-progress, completed
  workCategory: '',
  sector: '',

  // Date filters
  yearFrom: '',
  yearTo: '',

  // Sorting
  sortBy: 'utilizationPercentage',
  sortOrder: 'desc',
}

const normalizeRange = (
  minVal: any,
  maxVal: any,
  {
    minDefault,
    maxDefault,
    allowEqual = true,
  }: { minDefault?: number; maxDefault?: number; allowEqual?: boolean } = {}
) => {
  const hasMin = minVal !== undefined && minVal !== null && minVal !== ''
  const hasMax = maxVal !== undefined && maxVal !== null && maxVal !== ''
  let min = hasMin ? Number(minVal) : (minDefault ?? undefined)
  let max = hasMax ? Number(maxVal) : (maxDefault ?? undefined)
  if (Number.isNaN(min)) min = minDefault
  if (Number.isNaN(max)) max = maxDefault
  if (min !== undefined && max !== undefined) {
    if ((allowEqual && min > max) || (!allowEqual && min >= max)) {
      // Swap to a valid range rather than invalidating
      const t = min
      min = max
      max = t
    }
  }
  return { min, max }
}

const STORAGE_KEY = 'mplads_filters'

const NUMERIC_KEYS = ['lsTerm', 'minUtilization', 'maxUtilization', 'minAmount', 'maxAmount']

// Older builds stored numeric filters as strings ("" or "42"). Coerce them back
// to numbers, falling back to the default, so comparisons against the defaults
// (active-filter count, chips, API params) are reliable.
const normalizeFilters = (input: Record<string, any>): Record<string, any> => {
  const out = { ...input }
  NUMERIC_KEYS.forEach(key => {
    const raw = out[key]
    const num = raw === '' || raw === null || raw === undefined ? NaN : Number(raw)
    out[key] = Number.isFinite(num) ? num : defaultFilters[key]
  })
  if (!out.house) out.house = defaultFilters.house
  if (out.sortOrder !== 'asc' && out.sortOrder !== 'desc') out.sortOrder = defaultFilters.sortOrder
  if (!out.sortBy) out.sortBy = defaultFilters.sortBy
  return out
}

// Filters the search page can actually apply (the /summary/mps endpoint only
// understands search, state, house, ls_term, sortBy and order). Only these are
// counted as "active" and shown as chips; defaults never count.
// eslint-disable-next-line react-refresh/only-export-components
export const ACTIVE_FILTER_KEYS = ['state', 'house', 'lsTerm'] as const

// eslint-disable-next-line react-refresh/only-export-components
export const isFilterActive = (key: string, value: any, all: Record<string, any>) => {
  if (key === 'lsTerm') return all.house === 'Lok Sabha' && Number(value) !== defaultFilters.lsTerm
  if (value === '' || value === null || value === undefined) return false
  return value !== defaultFilters[key]
}

// eslint-disable-next-line react-refresh/only-export-components
export const useFilters = () => {
  const context = useContext(FilterContext)
  if (!context) {
    throw new Error('useFilters must be used within a FilterProvider')
  }
  return context
}

export const FilterProvider = ({ children }: { children: ReactNode }) => {
  // Initialize from localStorage synchronously to avoid read/write races
  const [filters, setFilters] = useState<Record<string, any>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return normalizeFilters({ ...defaultFilters, ...(saved ? JSON.parse(saved) : {}) })
    } catch (e) {
      console.error('Failed to parse saved filters:', e)
      return { ...defaultFilters }
    }
  })

  // Save filters to localStorage when they change (debounced)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
      } catch (e) {
        console.error('Failed to save filters to localStorage:', e)
      }
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [filters])

  // Cross-tab synchronization: listen for storage updates
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return
      try {
        const incoming = e.newValue ? JSON.parse(e.newValue) : null
        if (incoming && typeof incoming === 'object') {
          // Merge with defaults to avoid missing keys
          setFilters(prev => normalizeFilters({ ...defaultFilters, ...prev, ...incoming }))
        }
      } catch (err) {
        console.error('Failed to sync filters from storage:', err)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Enforce invariants: when viewing Both Houses, lock lsTerm to 18
  // Users can change term when house is specifically Lok Sabha
  useEffect(() => {
    if (filters.house === 'Both Houses' && Number(filters.lsTerm) !== 18) {
      setFilters(prev => ({ ...prev, lsTerm: 18 }))
    }
  }, [filters.house, filters.lsTerm])

  const updateFilter = useCallback((key: string, value: any) => {
    if (value === undefined) return
    setFilters(prev => normalizeFilters({ ...prev, [key]: value }))
  }, [])

  const updateMultipleFilters = useCallback((updates: Record<string, any>) => {
    if (!updates || typeof updates !== 'object') return
    const sanitized = { ...updates }
    // Remove undefineds to avoid clobbering
    Object.keys(sanitized).forEach(k => {
      if (sanitized[k] === undefined) delete sanitized[k]
    })
    setFilters(prev => {
      const next = { ...prev, ...sanitized }
      // Normalize ranges against the latest state (not a stale closure)
      if ('minAmount' in sanitized || 'maxAmount' in sanitized) {
        const { min, max } = normalizeRange(next.minAmount, next.maxAmount, {
          minDefault: 0,
          maxDefault: 0,
        })
        next.minAmount = min ?? 0
        next.maxAmount = max ?? 0
      }
      if ('minUtilization' in sanitized || 'maxUtilization' in sanitized) {
        const { min, max } = normalizeRange(next.minUtilization, next.maxUtilization, {
          minDefault: 0,
          maxDefault: 100,
        })
        next.minUtilization = min ?? 0
        next.maxUtilization = max ?? 100
      }
      return normalizeFilters(next)
    })
  }, [])

  const resetFilters = useCallback(() => {
    setFilters({ ...defaultFilters })
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  const getActiveFilterCount = useCallback(
    () => ACTIVE_FILTER_KEYS.filter(key => isFilterActive(key, filters[key], filters)).length,
    [filters]
  )

  // Params for GET /summary/mps. The endpoint only honours search, state,
  // house, ls_term, sortBy and order (plus page/limit), so nothing else is sent.
  const getApiParams = useCallback(() => {
    const params: Record<string, any> = {}
    if (filters.searchQuery) params.search = filters.searchQuery
    if (filters.state) params.state = filters.state
    if (filters.house) params.house = filters.house
    if (filters.house === 'Lok Sabha' && filters.lsTerm) params.ls_term = Number(filters.lsTerm)
    if (filters.sortBy) {
      params.sortBy = filters.sortBy
      params.order = filters.sortOrder === 'asc' ? 'asc' : 'desc'
    }
    return params
  }, [filters])

  const value = useMemo(
    () => ({
      filters,
      updateFilter,
      updateMultipleFilters,
      resetFilters,
      getActiveFilterCount,
      getApiParams,
    }),
    [filters, updateFilter, updateMultipleFilters, resetFilters, getActiveFilterCount, getApiParams]
  )

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
}
