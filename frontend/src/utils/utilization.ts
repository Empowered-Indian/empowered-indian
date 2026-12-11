// One definition of "high / medium / low" fund utilization for the whole site,
// so a state or MP gets the same colour and label on every page.
export const UTILIZATION_THRESHOLDS = { high: 80, medium: 50 } as const

export type UtilizationLevel = 'high' | 'medium' | 'low'

export const getUtilizationLevel = (percentage: number | null | undefined): UtilizationLevel => {
  const pct = Number(percentage) || 0
  if (pct >= UTILIZATION_THRESHOLDS.high) return 'high'
  if (pct >= UTILIZATION_THRESHOLDS.medium) return 'medium'
  return 'low'
}

export const UTILIZATION_LEVEL_LABELS: Record<UtilizationLevel, string> = {
  high: 'High performers',
  medium: 'Average performers',
  low: 'Needs improvement',
}

export const UTILIZATION_LEVEL_RANGES: Record<UtilizationLevel, string> = {
  high: `≥${UTILIZATION_THRESHOLDS.high}%`,
  medium: `${UTILIZATION_THRESHOLDS.medium}–${UTILIZATION_THRESHOLDS.high - 1}%`,
  low: `<${UTILIZATION_THRESHOLDS.medium}%`,
}

export const UTILIZATION_COLORS: Record<UtilizationLevel, string> = {
  high: '#16a34a',
  medium: '#d97706',
  low: '#dc2626',
}

// Plain-language explanation shown in the "What does this mean?" tooltip.
export const UTILIZATION_EXPLAINER =
  'Fund utilization is the share of the MP fund (MPLADS) that the MP has recommended for works, ' +
  'as defined by MoSPI (amount recommended ÷ amount allocated). Money actually spent is shown separately. ' +
  `${UTILIZATION_THRESHOLDS.high}% or more is high, ${UTILIZATION_THRESHOLDS.medium}–${UTILIZATION_THRESHOLDS.high - 1}% is average, below ${UTILIZATION_THRESHOLDS.medium}% needs improvement.`

export const UTILIZATION_BADGE_LABELS: Record<UtilizationLevel, string> = {
  high: 'High',
  medium: 'Average',
  low: 'Needs improvement',
}
