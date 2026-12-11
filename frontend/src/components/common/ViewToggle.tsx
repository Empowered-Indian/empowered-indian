import { LayoutGrid, List } from 'lucide-react'

import { cn } from '@/lib/utils'

export type ViewMode = 'grid' | 'list'

const OPTIONS = [
  { value: 'grid', label: 'Grid', Icon: LayoutGrid },
  { value: 'list', label: 'List', Icon: List },
] as const

// Grid/List switch for list toolbars: one bordered group, the active option
// filled, so the current view is always visible.
export const ViewToggle = ({
  value,
  onChange,
  className,
}: {
  value: ViewMode
  onChange: (value: ViewMode) => void
  className?: string
}) => (
  <div
    role="group"
    aria-label="View"
    className={cn('inline-flex h-10 gap-0.5 rounded-md border bg-background p-[3px]', className)}
  >
    {OPTIONS.map(({ value: option, label, Icon }) => (
      <button
        key={option}
        type="button"
        aria-pressed={value === option}
        onClick={() => onChange(option)}
        className="inline-flex h-full items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:text-foreground"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    ))}
  </div>
)

export default ViewToggle
