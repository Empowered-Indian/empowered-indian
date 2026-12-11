import { cn } from '@/lib/utils'

/**
 * Fixed-height Suspense fallback for lazily loaded charts. Pass the same height the
 * chart will occupy so nothing below it moves when the chart chunk arrives.
 */
const ChartPlaceholder = ({ height, className }: { height: number; className?: string }) => (
  <div
    aria-busy="true"
    aria-hidden="true"
    className={cn('w-full animate-pulse rounded-md bg-muted/60', className)}
    style={{ height }}
  />
)

export default ChartPlaceholder
