import { cn } from '@/lib/utils'
import { getUtilizationLevel } from '@/utils/utilization'

const fill = { high: 'bg-level-high', medium: 'bg-level-medium', low: 'bg-level-low' }

// Thin progress bar coloured by the shared utilization thresholds.
export const UtilizationBar = ({
  value,
  className,
  label,
}: {
  value: number
  className?: string
  label?: string
}) => {
  const pct = Math.max(0, Math.min(Number(value) || 0, 100))
  return (
    <div
      role="meter"
      aria-label={label || 'Fund utilization'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn('h-full rounded-full', fill[getUtilizationLevel(value)])}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export default UtilizationBar
