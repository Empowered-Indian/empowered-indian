import { Badge } from '@/components/ui/badge'
import { getUtilizationLevel, UTILIZATION_BADGE_LABELS } from '@/utils/utilization'

// "High / Average / Needs improvement" pill, from the shared thresholds.
export const UtilizationBadge = ({
  value,
  showValue = false,
  className,
}: {
  value: number | null | undefined
  /** Also show the percentage, e.g. "High · 86.2%". */
  showValue?: boolean
  className?: string
}) => {
  const level = getUtilizationLevel(value)
  return (
    <Badge variant={level} className={className}>
      {UTILIZATION_BADGE_LABELS[level]}
      {showValue && value !== null && value !== undefined && (
        <span className="num">· {Number(value).toFixed(1)}%</span>
      )}
    </Badge>
  )
}

export default UtilizationBadge
