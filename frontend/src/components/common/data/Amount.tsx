import { formatINRCompact, formatINRCurrency } from '@/utils/formatters'
import { cn } from '@/lib/utils'

// The one way to show money and percentages on screen, so "₹", "Cr" and
// decimals match everywhere. (PDFs use formatINRCompactPlain instead.)

type AmountProps = {
  value: number | null | undefined
  /** "compact" → ₹1,326.5 Cr (default); "exact" → ₹13,26,50,000 */
  format?: 'compact' | 'exact'
  /** Shown when the value is missing. */
  fallback?: string
  className?: string
}

export const formatAmount = (
  value: number | null | undefined,
  format: 'compact' | 'exact' = 'compact',
  fallback = '—'
) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return fallback
  return format === 'exact' ? formatINRCurrency(value) : formatINRCompact(value)
}

export const Amount = ({ value, format = 'compact', fallback = '—', className }: AmountProps) => {
  const text = formatAmount(value, format, fallback)
  const exact = value === null || value === undefined ? undefined : formatINRCurrency(value)
  return (
    <span className={cn('num', className)} title={format === 'compact' ? exact : undefined}>
      {text}
    </span>
  )
}

export const formatPercent = (value: number | null | undefined, digits = 1, fallback = '—') => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return fallback
  return `${Number(value).toFixed(digits)}%`
}

export const Percent = ({
  value,
  digits = 1,
  fallback = '—',
  className,
}: {
  value: number | null | undefined
  digits?: number
  fallback?: string
  className?: string
}) => <span className={cn('num', className)}>{formatPercent(value, digits, fallback)}</span>

export const formatCount = (value: number | null | undefined, fallback = '—') =>
  value === null || value === undefined ? fallback : Number(value).toLocaleString('en-IN')
