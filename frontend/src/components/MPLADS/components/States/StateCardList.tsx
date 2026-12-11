import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { DataTable, formatAmount, type Column as DataColumn } from '@/components/common/data'
import { getUtilizationLevel } from '../../../../utils/utilization'

type SortKey =
  | 'id'
  | 'state'
  | 'mpCount'
  | 'totalAllocated'
  | 'totalExpenditure'
  | 'utilizationPercentage'
  | 'totalWorksCompleted'
  | 'recommendedWorksCount'

type Column = { key: SortKey; label: string; numeric: boolean }

const COLUMNS: Column[] = [
  { key: 'id', label: '#', numeric: true },
  { key: 'state', label: 'State / UT', numeric: false },
  { key: 'mpCount', label: 'MPs', numeric: true },
  { key: 'totalAllocated', label: 'Allocated', numeric: true },
  { key: 'totalExpenditure', label: 'Spent', numeric: true },
  { key: 'utilizationPercentage', label: 'Utilization', numeric: true },
  { key: 'totalWorksCompleted', label: 'Works completed', numeric: true },
  { key: 'recommendedWorksCount', label: 'Works recommended', numeric: true },
]

const levelText = {
  high: 'text-level-high-fg',
  medium: 'text-level-medium-fg',
  low: 'text-level-low-fg',
}
const levelFill = { high: 'bg-level-high', medium: 'bg-level-medium', low: 'bg-level-low' }

const formatCount = (n: number | null) =>
  n == null ? '—' : new Intl.NumberFormat('en-IN').format(n)

const slugFor = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

const normalizeRow = (s: any) => ({
  state: s.state || s.name || 'Unknown',
  mpCount: s.mpCount ?? s.totalMPs ?? 0,
  totalAllocated: s.totalAllocated ?? null,
  totalExpenditure: s.totalExpenditure ?? null,
  utilizationPercentage: Number(s.utilizationPercentage) || 0,
  totalWorksCompleted: s.totalWorksCompleted ?? s.completedWorksCount ?? 0,
  recommendedWorksCount: s.recommendedWorksCount ?? s.totalWorksRecommended ?? null,
  raw: s,
})

const StateCardList = ({ states = [], onSortedStatesChange }: any) => {
  const navigate = useNavigate()
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'state',
    direction: 'asc',
  })

  const rows = useMemo(() => {
    const mapped = states.map(normalizeRow)
    // Stable "#" column: position in alphabetical order.
    const alpha = [...mapped].sort((a, b) => a.state.localeCompare(b.state))
    const idOf = new Map(alpha.map((r, i) => [r, i + 1]))
    const withIds = mapped.map(r => ({ ...r, id: idOf.get(r) || 0 }))

    const { key, direction } = sortConfig
    const dir = direction === 'asc' ? 1 : -1
    return withIds.sort((a, b) => {
      const va = a[key]
      const vb = b[key]
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'string') return va.localeCompare(vb) * dir
      return (va - vb) * dir
    })
  }, [states, sortConfig])

  // Report the sorted order to the parent (PDF export) after render, never
  // during it. The callback is read from a ref so a new function identity
  // on each parent render can't retrigger the effect.
  const onSortedRef = useRef(onSortedStatesChange)
  onSortedRef.current = onSortedStatesChange
  // Keyed on a signature of the order, so a parent passing a fresh but
  // identical array each render doesn't trigger another update.
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const orderSignature = rows.map(r => `${r.state}:${r.utilizationPercentage}`).join('|')
  useEffect(() => {
    if (typeof onSortedRef.current === 'function') {
      onSortedRef.current(rowsRef.current.map(r => r.raw))
    }
  }, [orderSignature])

  const requestSort = (key: SortKey) => {
    setSortConfig(prev =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'state' || key === 'id' ? 'asc' : 'desc' }
    )
  }

  type Row = (typeof rows)[number]
  const cellFor = (key: SortKey, row: Row) => {
    switch (key) {
      case 'id':
        return <span className="text-muted-foreground">{row.id}</span>
      case 'state':
        return (
          <Link
            to={`/mplads/states/${slugFor(row.state)}`}
            onClick={e => e.stopPropagation()}
            className="rounded font-semibold text-foreground no-underline hover:text-primary hover:underline"
          >
            {row.state}
          </Link>
        )
      case 'mpCount':
        return formatCount(row.mpCount)
      case 'totalAllocated':
        return formatAmount(row.totalAllocated)
      case 'totalExpenditure':
        return formatAmount(row.totalExpenditure)
      case 'utilizationPercentage': {
        const level = getUtilizationLevel(row.utilizationPercentage)
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <span className={cn('min-w-[3.25rem] font-semibold', levelText[level])}>
              {row.utilizationPercentage.toFixed(1)}%
            </span>
            <span
              className="block h-1.5 w-14 overflow-hidden rounded-full bg-muted"
              aria-hidden="true"
            >
              <span
                className={cn('block h-full rounded-full', levelFill[level])}
                style={{
                  width: `${Math.min(Math.max(row.utilizationPercentage, 0), 100)}%`,
                }}
              />
            </span>
          </div>
        )
      }
      case 'totalWorksCompleted':
        return formatCount(row.totalWorksCompleted)
      case 'recommendedWorksCount':
        return formatCount(row.recommendedWorksCount)
    }
  }

  const columns: DataColumn<Row>[] = COLUMNS.map(col => ({
    key: col.key,
    header: col.label,
    numeric: col.numeric,
    sortable: true,
    className: cn('whitespace-nowrap', col.key === 'state' && 'w-[30%]'),
    cell: row => cellFor(col.key, row),
  }))

  return (
    <div role="region" aria-label="States table" tabIndex={0} className="rounded-xl">
      <DataTable
        caption="States and union territories"
        className="[&_table]:min-w-[820px]"
        columns={columns}
        rows={rows}
        rowKey={row => row.state}
        empty="No states available"
        sort={{ key: sortConfig.key, order: sortConfig.direction }}
        onSortChange={next => {
          if (!next) return
          // Same as before: name and # columns start A→Z / 1→n, numbers start high→low.
          requestSort(next.key as SortKey)
        }}
        // Whole row is clickable with the mouse; the name link is the keyboard
        // and screen reader target.
        onRowClick={row => navigate(`/mplads/states/${slugFor(row.state)}`)}
      />
    </div>
  )
}

export default StateCardList
