import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useParams, Link } from 'react-router-dom'
import { CircleCheck, CircleX, House, Mail } from 'lucide-react'
import { API_BASE_URL, API_ENDPOINTS } from '../utils/constants/api'
import Seo from './common/Seo'
import SiteHeader from './common/SiteHeader'
import { Spinner } from '@/components/common/page'
import { Button } from '@/components/ui/button'

const TITLE =
  'mb-4 font-display text-2xl font-semibold leading-tight text-foreground sm:text-[1.75rem]'
const TEXT = 'mb-3 text-[0.9375rem] leading-relaxed text-muted-foreground'

// Page frame: site top bar and a centred card.
const Frame = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-background">
    <Seo title="Unsubscribe" noindex />
    <SiteHeader />
    <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-[500px] rounded-xl border bg-card px-5 py-8 text-center sm:p-12">
        {children}
      </div>
    </main>
  </div>
)

const UnsubscribeSuccess = () => {
  const location = useLocation()
  const { token } = useParams()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // If we have a token in the URL, process the unsubscribe
    if (token) {
      handleUnsubscribe(token)
    } else {
      // Otherwise, just get email from query params (redirected from backend)
      const params = new URLSearchParams(location.search)
      const emailParam = params.get('email')
      if (emailParam) {
        setEmail(decodeURIComponent(emailParam))
      }
    }
  }, [location, token])

  const handleUnsubscribe = async unsubscribeToken => {
    setLoading(true)
    try {
      const response = await fetch(
        `${API_BASE_URL}${API_ENDPOINTS.MAILING_LIST_UNSUBSCRIBE}/${unsubscribeToken}`
      )

      if (response.ok) {
        const result = await response.json()
        setEmail(result.email || '')
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to unsubscribe')
      }
    } catch (err) {
      console.error('Unsubscribe error:', err)
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Frame>
        <div role="status">
          <Spinner className="mx-auto mb-4 h-6 w-6" />
          <h1 className={TITLE}>Processing Unsubscribe...</h1>
          <p className={TEXT}>Please wait while we process your request.</p>
        </div>
      </Frame>
    )
  }

  if (error) {
    return (
      <Frame>
        <CircleX className="mx-auto mb-4 h-6 w-6 text-destructive" aria-hidden="true" />
        <h1 className={TITLE}>Unsubscribe Failed</h1>
        <p role="alert" className="mb-8 text-[0.9375rem] font-medium text-destructive">
          {error}
        </p>
        <Button asChild>
          <Link to="/" className="no-underline">
            <House aria-hidden="true" />
            Back to Homepage
          </Link>
        </Button>
      </Frame>
    )
  }

  return (
    <Frame>
      <CircleCheck className="mx-auto mb-4 h-6 w-6 text-green-600" aria-hidden="true" />

      <h1 className={TITLE}>Successfully Unsubscribed</h1>

      {email && (
        <p className="mb-6 flex items-center justify-center gap-2 rounded-md border bg-slate-50 px-4 py-3 text-sm font-medium text-foreground">
          <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {email} has been removed from our mailing list
          </span>
        </p>
      )}

      <div className="mb-8">
        <p className={TEXT}>
          You have been successfully unsubscribed from Empowered Indian updates.
        </p>
        <p className={TEXT}>You will no longer receive newsletters or notifications from us.</p>
        <p className={TEXT}>
          We're sorry to see you go! If you change your mind, you can always subscribe again on our
          website.
        </p>
      </div>

      <div className="mb-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
        <Button asChild>
          <Link to="/" className="no-underline">
            <House aria-hidden="true" />
            Back to Homepage
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/mplads" className="text-foreground no-underline">
            Explore MPLADS Data
          </Link>
        </Button>
      </div>

      <div className="border-t pt-6">
        <p className="m-0 text-[0.8125rem] text-muted-foreground">
          Have feedback about why you unsubscribed?{' '}
          <a
            href="https://twitter.com/roshanasingh6"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary no-underline hover:underline"
          >
            Let us know on Twitter
          </a>
        </p>
      </div>
    </Frame>
  )
}

export default UnsubscribeSuccess
