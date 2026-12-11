import { useState, useEffect } from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import SkeletonLoader from './SkeletonLoader'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type LoadingType = 'default' | 'skeleton' | 'table' | 'chart' | 'minimal' | 'inline'
type LoadingSize = 'small' | 'medium' | 'large'

type LoadingStateProps = {
  type?: LoadingType
  message?: string
  size?: LoadingSize
  showProgress?: boolean
  progressValue?: number
  timeout?: number
  onTimeout?: () => void
  className?: string
  forceTimeout?: boolean
}

const SPINNER_SIZE: Record<LoadingSize, string> = {
  small: 'h-5 w-5',
  medium: 'h-8 w-8',
  large: 'h-10 w-10',
}

const WRAPPER_BY_TYPE: Partial<Record<LoadingType, string>> = {
  table: 'min-h-[360px] w-full rounded-xl border bg-card',
  chart: 'min-h-[300px] w-full rounded-xl border bg-card',
}

const WRAPPER_BY_SIZE: Record<LoadingSize, string> = {
  small: 'p-4',
  medium: 'px-4 py-6 sm:p-8',
  large: 'min-h-[180px] px-4 py-8 sm:min-h-[240px] sm:p-12',
}

const LoadingState = ({
  type = 'default',
  message = 'Loading...',
  size = 'medium',
  showProgress = false,
  progressValue = 0,
  timeout = 30000, // 30 seconds
  onTimeout,
  className = '',
  forceTimeout = false,
}: LoadingStateProps) => {
  const [hasTimedOut, setHasTimedOut] = useState(false)
  const [dots, setDots] = useState('')

  // Round progress value to avoid decimals
  const roundedProgress = Math.round(progressValue)

  // Animated dots for loading message
  useEffect(() => {
    const interval = setInterval(() => {
      setDots(prev => (prev.length >= 3 ? '' : prev + '.'))
    }, 500)

    return () => clearInterval(interval)
  }, [])

  // Timeout handling
  useEffect(() => {
    if (timeout > 0) {
      const timer = setTimeout(() => {
        setHasTimedOut(true)
        onTimeout?.()
      }, timeout)

      return () => clearTimeout(timer)
    }
  }, [timeout, onTimeout])

  if (forceTimeout || hasTimedOut) {
    return (
      <div
        role="alert"
        className={cn('flex flex-col items-center justify-center px-4 py-8 sm:p-12', className)}
      >
        <div className="flex w-full max-w-[480px] flex-col items-center gap-3 rounded-xl border bg-card p-4 text-center sm:p-6">
          <RefreshCw className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <h3 className="font-sans text-lg font-semibold">Taking longer than expected</h3>
          <p className="text-sm text-muted-foreground">
            The request is taking longer than usual. This might be due to high server load.
          </p>
          <Button variant="default" className="mt-1" onClick={() => window.location.reload()}>
            Refresh Page
          </Button>
        </div>
      </div>
    )
  }

  const renderLoadingContent = () => {
    switch (type) {
      case 'skeleton':
        return <SkeletonLoader type="card" count={3} />

      case 'table':
        return <SkeletonLoader type="table" />

      case 'chart':
        return <SkeletonLoader type="chart" />

      case 'minimal':
        return (
          <span className="inline-flex items-center justify-center p-2">
            <LoaderCircle
              className="h-4 w-4 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">{message}</span>
          </span>
        )

      case 'inline':
        return (
          <span className="inline-flex items-center gap-2 py-1 text-sm font-medium text-muted-foreground">
            <LoaderCircle
              className="h-4 w-4 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span>
              {message}
              {dots}
            </span>
          </span>
        )

      default:
        return (
          <div className="flex flex-col items-center gap-3">
            <LoaderCircle
              className={cn(
                'animate-spin text-primary motion-reduce:animate-none',
                SPINNER_SIZE[size]
              )}
              aria-hidden="true"
            />
            {showProgress && (
              <div className="h-1.5 w-[120px] overflow-hidden rounded-full border bg-muted sm:w-[140px]">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-500"
                  style={{ width: `${roundedProgress}%` }}
                />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <p className="m-0 text-sm font-medium text-muted-foreground">
                {message}
                {dots}
              </p>
              {showProgress && (
                <span className="num text-xs text-muted-foreground">{roundedProgress}%</span>
              )}
            </div>
          </div>
        )
    }
  }

  const isBlock = type !== 'minimal' && type !== 'inline'
  const isSkeleton = type === 'skeleton' || type === 'table' || type === 'chart'

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col justify-center',
        isSkeleton ? 'items-stretch' : 'items-center text-center',
        isBlock ? WRAPPER_BY_SIZE[size] : 'p-0',
        WRAPPER_BY_TYPE[type],
        className
      )}
    >
      {renderLoadingContent()}
    </div>
  )
}

// Specialized loading components for common use cases
export const TableLoadingState = ({ message = 'Loading data...', ...props }: LoadingStateProps) => (
  <LoadingState type="table" message={message} {...props} />
)

export const ChartLoadingState = ({
  message = 'Loading chart...',
  ...props
}: LoadingStateProps) => <LoadingState type="chart" message={message} {...props} />

export const InlineLoadingState = ({ message = 'Loading...', ...props }: LoadingStateProps) => (
  <LoadingState type="inline" message={message} size="small" {...props} />
)

export const MinimalLoadingState = (props: LoadingStateProps) => (
  <LoadingState type="minimal" size="small" {...props} />
)

// Enhanced loading state with filter feedback
export const FilterLoadingState = ({
  message = 'Applying filters...',
  filtersCount = 0,
  ...props
}: LoadingStateProps & { filtersCount?: number }) => (
  <LoadingState
    type="inline"
    message={
      filtersCount > 0
        ? `Applying ${filtersCount} filter${filtersCount > 1 ? 's' : ''}...`
        : message
    }
    size="small"
    {...props}
  />
)

// Search results loading state
export const SearchLoadingState = ({
  query = '',
  message = 'Searching...',
  ...props
}: LoadingStateProps & { query?: string }) => (
  <LoadingState
    type="inline"
    message={query ? `Searching for "${query}"...` : message}
    size="small"
    {...props}
  />
)

export default LoadingState
