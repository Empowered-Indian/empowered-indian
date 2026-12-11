import { CircleAlert, RefreshCw, House } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'

type ErrorDisplayProps = {
  error?: any
  onRetry?: () => void
  title?: string
  showHomeButton?: boolean
  customActions?: ReactNode
}

const ErrorDisplay = ({
  error,
  onRetry,
  title = 'Something went wrong',
  showHomeButton = true,
  customActions = null,
}: ErrorDisplayProps) => {
  const navigate = useNavigate()

  // Extract error message
  const getErrorMessage = () => {
    if (typeof error === 'string') return error
    if (error?.message) return error.message
    if (error?.response?.data?.message) return error.response.data.message
    if (error?.response?.status === 404) return 'The requested data was not found.'
    if (error?.response?.status === 500) return 'Server error. Please try again later.'
    if (error?.response?.status === 503)
      return 'Service temporarily unavailable. Please try again later.'
    if (error?.code === 'NETWORK_ERROR')
      return 'Network connection error. Please check your internet connection.'
    return 'An unexpected error occurred. Please try again.'
  }

  // Get error suggestions based on error type
  const getErrorSuggestions = () => {
    const message = getErrorMessage().toLowerCase()
    const suggestions = []
    if (message.includes('network') || message.includes('connection')) {
      suggestions.push('Check your internet connection')
      suggestions.push("Try disabling VPN if you're using one")
    } else if (message.includes('not found') || error?.response?.status === 404) {
      suggestions.push('The data may have been moved or deleted')
      suggestions.push('Try searching for similar data')
    } else if (message.includes('server') || error?.response?.status >= 500) {
      suggestions.push('Wait a few minutes and try again')
      suggestions.push('If the problem persists, contact support')
    } else if (message.includes('timeout')) {
      suggestions.push('The server is taking too long to respond')
      suggestions.push('Try again with fewer filters or a smaller date range')
    }

    if (suggestions.length === 0) {
      suggestions.push('Refresh the page and try again')
      suggestions.push('Clear your browser cache')
    }
    return suggestions
  }

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center sm:p-6"
    >
      <CircleAlert className="h-6 w-6 text-destructive" aria-hidden="true" />
      <h2 className="font-sans text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{getErrorMessage()}</p>
      <div className="mt-2 w-full border-t pt-3 text-left">
        <h3 className="font-sans mb-1.5 text-xs font-medium text-muted-foreground">
          What you can try:
        </h3>
        <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-foreground marker:text-muted-foreground">
          {getErrorSuggestions().map((suggestion, index) => (
            <li key={index}>{suggestion}</li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-3">
        {onRetry && (
          <Button onClick={onRetry} aria-label="Retry loading data" variant="default">
            <RefreshCw aria-hidden="true" />
            Try Again
          </Button>
        )}

        {showHomeButton && (
          <Button onClick={() => navigate('/mplads')} aria-label="Go to homepage" variant="outline">
            <House aria-hidden="true" />
            Go to Dashboard
          </Button>
        )}
        {customActions}
      </div>

      {import.meta.env.DEV && error?.stack && (
        <details className="mt-3 w-full text-left text-xs text-muted-foreground">
          <summary className="cursor-pointer">Technical Details</summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2">
            {error.stack}
          </pre>
        </details>
      )}
    </div>
  )
}

export default ErrorDisplay
