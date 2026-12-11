import { useState, useEffect, useRef } from 'react'
import { Calendar, Info } from 'lucide-react'
import { worksAPI } from '../../../../services/api'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { StatGroup, Spinner } from '@/components/common/page'
import { Amount } from '@/components/common/data'
import { Badge } from '@/components/ui/badge'

type PaymentDetailsModalProps = {
  workId?: string | number
  recommendationId?: string | number
  workDescription?: string
  onClose: () => void
}

const PaymentDetailsModal = ({
  workId,
  recommendationId,
  workDescription,
  onClose,
}: PaymentDetailsModalProps) => {
  const [paymentData, setPaymentData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Put focus back on the button that opened the dialog once it closes. The
  // parent unmounts this component on close, so do it on unmount.
  const openerRef = useRef<HTMLElement | null>(
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null
  )
  useEffect(() => {
    const opener = openerRef.current
    return () => {
      setTimeout(() => {
        const active = document.activeElement
        if (opener?.isConnected && (!active || active === document.body)) opener.focus()
      }, 0)
    }
  }, [])

  useEffect(() => {
    const fetchPaymentDetails = async () => {
      try {
        setLoading(true)
        let response
        if (workId) {
          response = await worksAPI.getWorkPayments(workId)
        } else if (recommendationId) {
          response = await worksAPI.getRecommendationPayments(recommendationId)
        }
        setPaymentData(response.data)
      } catch (err) {
        setError(err.message || 'Failed to load payment details')
      } finally {
        setLoading(false)
      }
    }

    if (workId || recommendationId) {
      fetchPaymentDetails()
    }
  }, [workId, recommendationId])

  const formatDate = dateString => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const CONTENT = 'w-[calc(100vw-2rem)] max-w-[800px] gap-0 rounded-xl p-0 sm:rounded-xl'
  const header = (
    <DialogHeader className="border-b px-4 py-3 pr-12 text-left sm:px-6 sm:py-4">
      <DialogTitle className="font-sans text-lg">Payment Details</DialogTitle>
    </DialogHeader>
  )

  if (loading) {
    return (
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className={CONTENT}>
          {header}
          <DialogDescription className="sr-only">Loading payment details</DialogDescription>
          <div
            role="status"
            className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-sm text-muted-foreground"
          >
            <Spinner className="h-8 w-8" />
            <p>Loading payment details...</p>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (error || !paymentData) {
    return (
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className={CONTENT}>
          {header}
          <DialogDescription className="sr-only">Payment details unavailable</DialogDescription>
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-center text-sm text-muted-foreground">
            <Info className="h-6 w-6 text-destructive" aria-hidden="true" />
            <p>{error || 'No payment data available for this work'}</p>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  const summaryItems = [
    { label: 'Total Installments', value: paymentData.summary.totalInstallments },
    {
      label: 'Total Amount Paid',
      value: <Amount value={paymentData.summary.totalAmountPaid} />,
    },
    { label: 'Successful Payments', value: paymentData.summary.successfulPayments },
    ...(paymentData.summary.pendingPayments > 0
      ? [{ label: 'Pending Payments', value: paymentData.summary.pendingPayments }]
      : []),
  ]

  const statusVariant = (status: string) => {
    const s = String(status).toLowerCase()
    if (s.includes('success')) return 'high' as const
    if (s.includes('pending')) return 'medium' as const
    return 'default' as const
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className={`${CONTENT} max-h-[90vh] overflow-y-auto`}>
        {header}
        <DialogDescription className="sr-only">
          Detailed payment information for {workDescription || paymentData.workDetails.description}
        </DialogDescription>

        <div className="space-y-5 p-4 sm:p-6">
          {/* Work Info */}
          <section>
            <h4 className="font-sans mb-2 text-base font-semibold">Work Information</h4>
            <p className="mb-3 text-[0.9375rem] leading-relaxed text-foreground">
              {workDescription || paymentData.workDetails.description}
            </p>
            <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-4">
              <span>
                <strong className="font-medium text-foreground">MP:</strong>{' '}
                {paymentData.workDetails.mpName}
              </span>
              <span>
                <strong className="font-medium text-foreground">Constituency:</strong>{' '}
                {paymentData.workDetails.constituency}
              </span>
              <span>
                <strong className="font-medium text-foreground">Work ID:</strong>{' '}
                {paymentData.workId}
              </span>
            </div>
          </section>

          {/* Payment Summary */}
          <section>
            <h4 className="font-sans mb-2 text-base font-semibold">Payment Summary</h4>
            <StatGroup items={summaryItems} />
          </section>

          {/* Payment Timeline */}
          <section>
            <h4 className="font-sans mb-2 text-base font-semibold">Payment Timeline</h4>
            <ol className="m-0 max-h-[400px] list-none divide-y overflow-y-auto rounded-xl border p-0">
              {paymentData.paymentTimeline.map((timelineItem, index) => (
                <li key={index} className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-5">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground sm:min-w-[140px]">
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formatDate(timelineItem.date)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">
                        {timelineItem.count} payment{timelineItem.count > 1 ? 's' : ''}
                      </span>
                      <Amount value={timelineItem.totalAmount} className="font-semibold" />
                    </div>
                    {timelineItem.count <= 5 && (
                      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                        {timelineItem.payments.map((payment, payIndex) => (
                          <li
                            key={payIndex}
                            className="flex items-center justify-between gap-3 rounded-md bg-muted/60 px-3 py-2 text-sm"
                          >
                            <Amount value={payment.amount} className="font-medium" />
                            <Badge variant={statusVariant(payment.status)}>{payment.status}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                    {timelineItem.count > 5 && (
                      <p className="rounded-md bg-muted/60 px-3 py-2 text-sm italic text-muted-foreground">
                        Multiple payments on this date - {timelineItem.count} total
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Payment Period */}
          <div className="flex flex-col gap-3 border-t pt-4 text-sm text-muted-foreground sm:flex-row sm:gap-8">
            <div>
              <strong className="font-medium text-foreground">First Payment:</strong>{' '}
              {formatDate(paymentData.summary.firstPaymentDate)}
            </div>
            <div>
              <strong className="font-medium text-foreground">Latest Payment:</strong>{' '}
              {formatDate(paymentData.summary.lastPaymentDate)}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default PaymentDetailsModal
