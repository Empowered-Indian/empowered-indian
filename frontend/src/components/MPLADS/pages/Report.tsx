import { useState } from 'react'
import { Check, MessageSquare, Send, TriangleAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { sanitizeInput, sanitizeEmail } from '../../../utils/inputSanitization'
import { API_BASE_URL } from '../../../utils/constants/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import Seo from '@/components/common/Seo'

type ReportTab = 'feedback' | 'data-issue'

const TABS: { id: ReportTab; label: string; icon: typeof MessageSquare }[] = [
  { id: 'feedback', label: 'General feedback', icon: MessageSquare },
  { id: 'data-issue', label: 'Report data issue', icon: TriangleAlert },
]

// Layout helpers shared by both forms.
const formClass = 'mb-8 rounded-xl border bg-card p-6 md:p-8'
const rowClass = 'mb-4 grid grid-cols-1 gap-4 md:mb-5 md:grid-cols-2 md:gap-5'
const groupClass =
  'mb-5 [&>label]:mb-1.5 [&>label]:flex [&>label]:items-center [&>label]:justify-between [&>label]:text-sm [&>label]:font-medium [&>label]:text-gray-700'
const charCountClass = 'text-xs font-normal text-muted-foreground'

const Spinner = () => (
  <span
    aria-hidden="true"
    className="h-4 w-4 animate-spin rounded-full border-2 border-transparent border-t-current"
  />
)

const Report = () => {
  const [activeTab, setActiveTab] = useState<ReportTab>('feedback')

  const [isSubmitting, setIsSubmitting] = useState(false)

  // Feedback form state
  const [feedbackForm, setFeedbackForm] = useState({
    type: 'general',
    title: '',
    description: '',
    category: 'general',
    contactEmail: '',
    priority: 'medium',
  })

  // Data issue form state
  const [dataIssueForm, setDataIssueForm] = useState({
    issueType: 'incorrect_data',
    description: '',
    location: '',
    mpName: '',
    workId: '',
    expectedValue: '',
    actualValue: '',
    contactEmail: '',
  })

  const submitFeedback = async formData => {
    try {
      const response = await fetch(`${API_BASE_URL}/feedback/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          userAgent: navigator.userAgent,
          url: window.location.href,
        }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Feedback submitted successfully!')
        setFeedbackForm({
          type: 'general',
          title: '',
          description: '',
          category: 'general',
          contactEmail: '',
          priority: 'medium',
        })
      } else {
        throw new Error(result.message || 'Failed to submit feedback')
      }
    } catch (error) {
      toast.error('Failed to submit feedback. Please try again.')
      console.error('Error submitting feedback:', error)
    }
  }

  const submitDataIssue = async formData => {
    try {
      const response = await fetch(`${API_BASE_URL}/feedback/report-data-issue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Data issue reported successfully!')
        setDataIssueForm({
          issueType: 'incorrect_data',
          description: '',
          location: '',
          mpName: '',
          workId: '',
          expectedValue: '',
          actualValue: '',
          contactEmail: '',
        })
      } else {
        throw new Error(result.message || 'Failed to report issue')
      }
    } catch (error) {
      toast.error('Failed to report issue. Please try again.')
      console.error('Error reporting data issue:', error)
    }
  }

  const handleFeedbackSubmit = async e => {
    e.preventDefault()
    if (!feedbackForm.title.trim() || !feedbackForm.description.trim()) {
      toast.error('Please fill in all required fields')
      return
    }

    setIsSubmitting(true)
    await submitFeedback(feedbackForm)
    setIsSubmitting(false)
  }

  const handleDataIssueSubmit = async e => {
    e.preventDefault()
    if (!dataIssueForm.description.trim()) {
      toast.error('Please describe the data issue')
      return
    }

    setIsSubmitting(true)
    await submitDataIssue(dataIssueForm)
    setIsSubmitting(false)
  }

  return (
    <div className="w-full p-4 md:p-6">
      <div className="mb-8 text-center">
        <Seo
          title="Report an issue or send feedback"
          description="Spotted wrong MPLADS data or a problem with the site? Tell us and we will look into it."
          path="/mplads/report"
        />
        <h1 className="mb-2 text-2xl sm:text-3xl">Report an Issue</h1>
        <p className="text-base text-muted-foreground">
          Help us improve by reporting data issues or providing feedback
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={value => setActiveTab(value as ReportTab)}>
        <TabsList aria-label="Report type" className="mb-4 max-[420px]:flex max-[420px]:w-full">
          {TABS.map(tab => {
            const Icon = tab.icon
            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="max-[420px]:flex-1 max-[420px]:px-2 max-[420px]:text-[13px]"
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {tab.label}
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="feedback" asChild className="mt-0">
          <form className={formClass} onSubmit={handleFeedbackSubmit}>
            <div className="mb-8">
              <h2 className="font-sans mb-2 text-xl font-semibold">Submit Feedback</h2>
              <p>
                Share your experience, suggestions, or report bugs to help us improve the MPLADS
                dashboard.
              </p>
            </div>

            <div className={rowClass}>
              <div className={groupClass}>
                <Label htmlFor="feedback-type">Feedback Type *</Label>
                <Select
                  value={feedbackForm.type}
                  onValueChange={value => setFeedbackForm({ ...feedbackForm, type: value })}
                  required
                >
                  <SelectTrigger id="feedback-type">
                    <SelectValue placeholder="Select feedback type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General Feedback</SelectItem>
                    <SelectItem value="bug">Bug Report</SelectItem>
                    <SelectItem value="feature_request">Feature Request</SelectItem>
                    <SelectItem value="data_issue">Data Issue</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className={groupClass}>
                <Label htmlFor="feedback-category">Category *</Label>
                <Select
                  value={feedbackForm.category}
                  onValueChange={value => setFeedbackForm({ ...feedbackForm, category: value })}
                  required
                >
                  <SelectTrigger id="feedback-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="mp">MP Information</SelectItem>
                    <SelectItem value="work">Works/Projects</SelectItem>
                    <SelectItem value="expenditure">Expenditure Data</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className={groupClass}>
              <Label htmlFor="feedback-title">Title *</Label>
              <Input
                type="text"
                id="feedback-title"
                value={feedbackForm.title}
                onChange={e =>
                  setFeedbackForm({ ...feedbackForm, title: sanitizeInput(e.target.value) })
                }
                placeholder="Brief summary of your feedback"
                required
              />
            </div>

            <div className={groupClass}>
              <Label htmlFor="feedback-description">
                <span>Description *</span>
                <span className={charCountClass}>{feedbackForm.description.length}/1000</span>
              </Label>
              <Textarea
                id="feedback-description"
                value={feedbackForm.description}
                onChange={e =>
                  setFeedbackForm({
                    ...feedbackForm,
                    description: sanitizeInput(e.target.value, { maxLength: 1000 }),
                  })
                }
                placeholder="Please provide detailed information about your feedback"
                rows={6}
                maxLength={1000}
                required
              />
            </div>

            <div className={rowClass}>
              <div className={groupClass}>
                <Label htmlFor="feedback-priority">Priority</Label>
                <Select
                  value={feedbackForm.priority}
                  onValueChange={value => setFeedbackForm({ ...feedbackForm, priority: value })}
                >
                  <SelectTrigger id="feedback-priority">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className={groupClass}>
                <Label htmlFor="feedback-email">Contact Email (Optional)</Label>
                <Input
                  type="email"
                  id="feedback-email"
                  value={feedbackForm.contactEmail}
                  onChange={e =>
                    setFeedbackForm({
                      ...feedbackForm,
                      contactEmail: sanitizeEmail(e.target.value),
                    })
                  }
                  placeholder="your.email@example.com"
                />
              </div>
            </div>

            <Button type="submit" className="gap-2" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Submit Feedback
                </>
              )}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="data-issue" asChild className="mt-0">
          <form className={formClass} onSubmit={handleDataIssueSubmit}>
            <div className="mb-8">
              <h2 className="font-sans mb-2 text-xl font-semibold">Report Data Issue</h2>
              <p>
                Found incorrect, missing, or outdated information? Help us maintain accurate data by
                reporting issues.
              </p>
            </div>

            <div className={groupClass}>
              <Label htmlFor="issue-type">Issue Type *</Label>
              <Select
                value={dataIssueForm.issueType}
                onValueChange={value => setDataIssueForm({ ...dataIssueForm, issueType: value })}
                required
              >
                <SelectTrigger id="issue-type">
                  <SelectValue placeholder="Select issue type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="incorrect_data">Incorrect Data</SelectItem>
                  <SelectItem value="missing_data">Missing Data</SelectItem>
                  <SelectItem value="outdated_data">Outdated Data</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className={groupClass}>
              <Label htmlFor="issue-description">
                <span>Issue Description *</span>
                <span className={charCountClass}>{dataIssueForm.description.length}/1000</span>
              </Label>
              <Textarea
                id="issue-description"
                value={dataIssueForm.description}
                onChange={e =>
                  setDataIssueForm({
                    ...dataIssueForm,
                    description: sanitizeInput(e.target.value, { maxLength: 1000 }),
                  })
                }
                placeholder="Describe the data issue in detail"
                rows={5}
                maxLength={1000}
                required
              />
            </div>

            <div className={rowClass}>
              <div className={groupClass}>
                <Label htmlFor="issue-location">Location (State/Constituency)</Label>
                <Input
                  type="text"
                  id="issue-location"
                  value={dataIssueForm.location}
                  onChange={e =>
                    setDataIssueForm({ ...dataIssueForm, location: sanitizeInput(e.target.value) })
                  }
                  placeholder="e.g., Maharashtra, Mumbai North"
                />
              </div>

              <div className={groupClass}>
                <Label htmlFor="issue-mp">MP Name</Label>
                <Input
                  type="text"
                  id="issue-mp"
                  value={dataIssueForm.mpName}
                  onChange={e =>
                    setDataIssueForm({ ...dataIssueForm, mpName: sanitizeInput(e.target.value) })
                  }
                  placeholder="Name of the MP (if relevant)"
                />
              </div>
            </div>

            <div className={groupClass}>
              <Label htmlFor="issue-work-id">Work/Project ID (if applicable)</Label>
              <Input
                type="text"
                id="issue-work-id"
                value={dataIssueForm.workId}
                onChange={e =>
                  setDataIssueForm({ ...dataIssueForm, workId: sanitizeInput(e.target.value) })
                }
                placeholder="Project or work reference ID"
              />
            </div>

            <div className={rowClass}>
              <div className={groupClass}>
                <Label htmlFor="expected-value">Expected/Correct Value</Label>
                <Input
                  type="text"
                  id="expected-value"
                  value={dataIssueForm.expectedValue}
                  onChange={e =>
                    setDataIssueForm({
                      ...dataIssueForm,
                      expectedValue: sanitizeInput(e.target.value),
                    })
                  }
                  placeholder="What the correct data should be"
                />
              </div>

              <div className={groupClass}>
                <Label htmlFor="actual-value">Current/Incorrect Value</Label>
                <Input
                  type="text"
                  id="actual-value"
                  value={dataIssueForm.actualValue}
                  onChange={e =>
                    setDataIssueForm({
                      ...dataIssueForm,
                      actualValue: sanitizeInput(e.target.value),
                    })
                  }
                  placeholder="What is currently displayed"
                />
              </div>
            </div>

            <div className={groupClass}>
              <Label htmlFor="issue-email">Contact Email (Optional)</Label>
              <Input
                type="email"
                id="issue-email"
                value={dataIssueForm.contactEmail}
                onChange={e =>
                  setDataIssueForm({
                    ...dataIssueForm,
                    contactEmail: sanitizeEmail(e.target.value),
                  })
                }
                placeholder="your.email@example.com"
              />
            </div>

            <Button type="submit" className="gap-2" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner />
                  Reporting...
                </>
              ) : (
                <>
                  <TriangleAlert className="h-4 w-4" aria-hidden="true" />
                  Report Issue
                </>
              )}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <div className="rounded-xl bg-muted/50 p-6 md:p-8">
        <div className="mb-8">
          <h2 className="font-sans mb-4 text-lg font-semibold">What happens after you submit?</h2>
          <div className="flex flex-col gap-5 md:gap-4">
            {[
              {
                Icon: Check,
                title: 'Immediate Acknowledgment',
                text: 'Your feedback is received and logged in our system',
              },
              {
                Icon: MessageSquare,
                title: 'Review Process',
                text: 'Our team reviews your submission within 2-3 business days',
              },
              {
                Icon: Send,
                title: 'Follow-up',
                text: "If you provided an email, we'll update you on the resolution",
              },
            ].map(({ Icon, title, text }) => (
              <div key={title} className="flex items-start gap-3">
                <Icon
                  className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div>
                  <strong className="mb-1 block text-base font-semibold text-foreground">
                    {title}
                  </strong>
                  <p className="text-sm leading-normal text-muted-foreground">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-sans mb-4 text-lg font-semibold">Tips for effective reporting</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-normal text-muted-foreground">
            <li>Be specific about the issue or feedback</li>
            <li>Include relevant details like MP names, constituencies, or project IDs</li>
            <li>For data issues, mention both what you expected and what you found</li>
            <li>Provide your contact email if you want updates on the resolution</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default Report
