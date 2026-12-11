import { useState, useEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CircleCheck, CircleX } from 'lucide-react'
import { verifyEmail } from '../services/api/mailingList'
import Seo from './common/Seo'
import SiteHeader from './common/SiteHeader'
import { Spinner } from '@/components/common/page'
import { Button } from '@/components/ui/button'

const EmailVerification = () => {
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState('loading') // loading, success, error
  const [message, setMessage] = useState('')
  const token = searchParams.get('token')
  const hasVerified = useRef(false)

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Invalid verification link. Token is missing.')
      return
    }

    // Prevent multiple API calls
    if (hasVerified.current) {
      return
    }

    const handleVerification = async () => {
      try {
        hasVerified.current = true
        const response = await verifyEmail(token)
        setStatus('success')
        setMessage(response.message || 'Email verified successfully!')
      } catch (error) {
        console.error('Verification error:', error)
        setStatus('error')
        setMessage(
          error.response?.data?.message ||
            error.response?.data?.error ||
            'Verification failed. The link may be invalid or expired.'
        )
      }
    }

    handleVerification()
  }, [token])

  const renderContent = () => {
    switch (status) {
      case 'loading':
        return (
          <div role="status">
            <Spinner className="mx-auto mb-4 h-6 w-6" />
            <h1 className={TITLE}>Verifying your email...</h1>
            <p className={TEXT}>Please wait while we verify your email address.</p>
          </div>
        )

      case 'success':
        return (
          <div>
            <CircleCheck className="mx-auto mb-4 h-6 w-6 text-green-600" aria-hidden="true" />
            <h1 className={TITLE}>Email Verified!</h1>
            <p className={TEXT}>{message}</p>
            <p className={TEXT}>
              You're now subscribed to our mailing list and will receive updates about MPLADS data
              and features.
            </p>
          </div>
        )

      case 'error':
        return (
          <div role="alert">
            <CircleX className="mx-auto mb-4 h-6 w-6 text-destructive" aria-hidden="true" />
            <h1 className={TITLE}>Verification Failed</h1>
            <p className={TEXT}>{message}</p>
            <p className={TEXT}>
              If you continue to have issues, please contact our support team at{' '}
              <a
                href="mailto:roshan@empoweredindian.in"
                className="font-medium text-primary no-underline hover:underline"
              >
                roshan@empoweredindian.in
              </a>
              .
            </p>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Seo title="Verify your email" noindex />
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[480px] rounded-xl border bg-card px-5 py-8 text-center sm:p-12">
          <div className="mb-8">{renderContent()}</div>
          <div className="flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild>
              <Link to="/" className="no-underline">
                Return to Home
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/mplads" className="text-foreground no-underline">
                Go to Dashboard
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}

const TITLE =
  'mb-4 font-display text-2xl font-semibold leading-tight text-foreground sm:text-[1.75rem]'
const TEXT = 'my-2 text-[0.9375rem] leading-relaxed text-muted-foreground'

export default EmailVerification
