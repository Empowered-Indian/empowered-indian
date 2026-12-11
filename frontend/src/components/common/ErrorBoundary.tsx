import React from 'react'
import { TriangleAlert, RefreshCw, House } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryProps {
  children?: React.ReactNode
  level?: 'page' | 'section' | 'component' | string
  showDetails?: boolean
  onReset?: (() => void) | null
  fallback?: React.ComponentType<{
    error: any
    errorInfo: any
    onReset: () => void
    onGoHome: () => void
  }> | null
}

interface ErrorBoundaryState {
  hasError: boolean
  error: any
  errorInfo: any
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static defaultProps = {
    level: 'page', // 'page', 'section', 'component'
    showDetails: false,
    onReset: null,
    fallback: null,
  }
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError() {
    // Update state so the next render will show the fallback UI
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log error to console in development
    if (import.meta.env.DEV) {
      console.error('Error caught by boundary:', error, errorInfo)
    }

    // Update state with error details
    this.setState({
      error,
      errorInfo,
    })
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    })

    // Call custom reset handler if provided
    if (this.props.onReset) {
      this.props.onReset()
    } else {
      // Default: reload the page
      window.location.reload()
    }
  }

  handleGoHome = () => {
    window.location.href = '/'
  }

  handleReportError = () => {
    // In a real app, this would send error reports to a service
    const errorInfo = {
      error: this.state.error?.toString(),
      stack: this.state.error?.stack,
      componentStack: this.state.errorInfo?.componentStack,
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: new Date().toISOString(),
    }

    console.log('Error Report:', errorInfo)

    // Show user feedback
    alert('Error report has been logged. Thank you for helping us improve!')
  }

  render() {
    if (this.state.hasError) {
      const { fallback: CustomFallback } = this.props

      // If a custom fallback is provided, use it
      if (CustomFallback) {
        return (
          <CustomFallback
            error={this.state.error}
            errorInfo={this.state.errorInfo}
            onReset={this.handleReset}
            onGoHome={this.handleGoHome}
          />
        )
      }

      return (
        <div className="flex min-h-[60vh] items-center justify-center bg-muted/40 p-4 sm:p-8">
          <div
            role="alert"
            className="w-full max-w-[600px] rounded-xl border bg-card p-5 text-center shadow-sm sm:p-6"
          >
            <TriangleAlert className="mx-auto mb-3 h-6 w-6 text-destructive" aria-hidden="true" />
            <h1 className="mb-2 text-2xl">Something went wrong</h1>
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              We encountered an unexpected error. Don&apos;t worry, your data is safe.
            </p>

            <div className="mt-5 border-t pt-4 text-left">
              <h3 className="font-sans mb-2 text-sm font-semibold">What you can do:</h3>
              <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-foreground marker:text-muted-foreground">
                <li>Try refreshing the page</li>
                <li>Go back to the home page</li>
                <li>Check your internet connection</li>
                <li>Contact support if the issue persists</li>
              </ul>

              {import.meta.env.DEV && this.state.error && (
                <details className="mt-4 rounded-md border text-sm">
                  <summary className="cursor-pointer px-3 py-2 font-medium">
                    Technical Details (Development Only)
                  </summary>
                  <div className="space-y-3 border-t p-3">
                    <div>
                      <h4 className="font-sans mb-1 text-xs font-semibold text-muted-foreground">
                        Error Message:
                      </h4>
                      <pre className="whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-xs">
                        {this.state.error.toString()}
                      </pre>
                    </div>

                    {this.state.error.stack && (
                      <div>
                        <h4 className="font-sans mb-1 text-xs font-semibold text-muted-foreground">
                          Stack Trace:
                        </h4>
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-xs">
                          {this.state.error.stack}
                        </pre>
                      </div>
                    )}

                    {this.state.errorInfo?.componentStack && (
                      <div>
                        <h4 className="font-sans mb-1 text-xs font-semibold text-muted-foreground">
                          Component Stack:
                        </h4>
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-xs">
                          {this.state.errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </div>

            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              <Button
                variant="default"
                onClick={this.handleReset}
                title="Refresh the page and try again"
              >
                <RefreshCw aria-hidden="true" />
                Try Again
              </Button>
              <Button
                variant="outline"
                onClick={this.handleGoHome}
                title="Go back to the home page"
              >
                <House aria-hidden="true" />
                Go Home
              </Button>
              {!import.meta.env.DEV && (
                <Button
                  variant="ghost"
                  onClick={this.handleReportError}
                  title="Help us fix this issue by reporting it"
                >
                  Report Issue
                </Button>
              )}
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
