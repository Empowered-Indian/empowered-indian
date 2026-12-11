import { useState } from 'react'
import { sanitizeEmail } from '../../../../utils/inputSanitization'
import { Mail, CircleCheck, Info, CircleAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { subscribeToMailingList } from '../../../../services/api/mailingList'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const MailingListForm = () => {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [alreadySubscribed, setAlreadySubscribed] = useState(false)
  const [inlineError, setInlineError] = useState('')

  const handleSubmit = async e => {
    e.preventDefault()
    if (!email) return toast.error('Please enter your email')

    try {
      setLoading(true)
      setAlreadySubscribed(false)
      setInlineError('')
      const res = await subscribeToMailingList(email, { skipErrorToast: true })
      toast.success(res?.message || 'Verification email sent')
      setSubmitted(true)
    } catch (err) {
      const status = err?.response?.status
      const message = err?.response?.data?.message || err?.response?.data?.error
      if (status === 409) {
        setAlreadySubscribed(true)
      } else if (message) {
        setInlineError(message)
      } else {
        setInlineError('Something went wrong. Please try again later.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div role="status" className="flex flex-col items-center gap-1.5 text-center">
        <CircleCheck className="h-5 w-5 text-level-high" aria-hidden="true" />
        <h4 className="font-sans text-base font-semibold">Check your inbox</h4>
        <p className="text-sm text-muted-foreground">
          We sent a verification link to confirm your subscription.
        </p>
      </div>
    )
  }

  return (
    <form className="mx-auto flex w-full max-w-[420px] flex-col gap-2.5" onSubmit={handleSubmit}>
      <div className="relative w-full">
        <Mail
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          className="pl-9"
          type="email"
          aria-label="Email address"
          placeholder="Enter your email"
          value={email}
          onChange={e => setEmail(sanitizeEmail(e.target.value))}
          disabled={loading}
          required
        />
      </div>
      <Button type="submit" variant="default" className="w-full font-semibold" disabled={loading}>
        {loading ? 'Submitting…' : 'Subscribe'}
      </Button>
      {alreadySubscribed && (
        <div role="status" className="mt-1 flex items-center gap-2 text-[0.8125rem] text-primary">
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>This email is already subscribed and verified.</span>
        </div>
      )}
      {inlineError && !alreadySubscribed && (
        <div
          role="alert"
          className="mt-1 flex items-center gap-2 text-[0.8125rem] text-level-low-fg"
        >
          <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{inlineError}</span>
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">No spam. Unsubscribe anytime.</p>
    </form>
  )
}

export default MailingListForm
