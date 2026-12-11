import * as React from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

import { cn } from '@/lib/utils'

export type Column<T> = {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Right-align (numbers). */
  numeric?: boolean
  sortable?: boolean
  className?: string
}

export type SortState = { key: string; order: 'asc' | 'desc' } | null

// The one table style: sortable header buttons with aria-sort, right-aligned
// numbers, 44px rows, horizontal scroll inside the card on narrow screens.
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  onRowClick,
  caption,
  empty = 'Nothing to show',
  className,
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  sort?: SortState
  onSortChange?: (sort: SortState) => void
  onRowClick?: (row: T) => void
  caption?: string
  empty?: React.ReactNode
  className?: string
}) {
  const toggle = (key: string) => {
    if (!onSortChange) return
    if (sort?.key !== key) onSortChange({ key, order: 'desc' })
    else onSortChange({ key, order: sort.order === 'desc' ? 'asc' : 'desc' })
  }

  return (
    <div className={cn('overflow-x-auto rounded-xl border bg-card', className)}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-muted/50">
          <tr>
            {columns.map(col => {
              const active = sort?.key === col.key
              const ariaSort = active
                ? sort!.order === 'asc'
                  ? 'ascending'
                  : 'descending'
                : col.sortable
                  ? 'none'
                  : undefined
              const Icon = active ? (sort!.order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    'h-10 whitespace-nowrap border-b px-3 text-xs font-medium text-muted-foreground',
                    col.numeric ? 'text-right' : 'text-left',
                    col.className
                  )}
                >
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => toggle(col.key)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded hover:text-foreground',
                        active && 'text-foreground'
                      )}
                    >
                      {col.header}
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-8 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr
                key={rowKey(row, i)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'h-11 border-b last:border-b-0',
                  onRowClick && 'cursor-pointer hover:bg-muted/40'
                )}
              >
                {columns.map(col => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-3 py-2 align-middle',
                      col.numeric && 'num text-right',
                      col.className
                    )}
                  >
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default DataTable
