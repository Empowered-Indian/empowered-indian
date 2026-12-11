import { useState, useEffect, useCallback } from 'react'
import {
  Check,
  Clock,
  LogOut,
  MessageSquare,
  Play,
  RefreshCw,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { API_BASE_URL } from '../../../utils/constants/api'
import { getSubscribers } from '../../../services/api/mailingList'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { cn } from '@/lib/utils'
import { Pagination as SharedPagination } from '@/components/common/data'

// Status pill colours (same palette as before the Tailwind migration).
const STATUS_CLASS = {
  'status-open': 'bg-blue-100 text-blue-800',
  'status-progress': 'bg-amber-100 text-amber-800',
  'status-resolved': 'bg-emerald-100 text-emerald-800',
  'status-closed': 'bg-gray-100 text-gray-700',
  'status-reported': 'bg-red-100 text-red-800',
  'status-investigating': 'bg-amber-400 text-amber-800',
  'status-fixed': 'bg-emerald-100 text-emerald-800',
  'status-invalid': 'bg-gray-100 text-gray-500',
}
const PRIORITY_CLASS = {
  low: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-red-100 text-red-800',
}

const iconSm = 'h-4 w-4 shrink-0'
const statusBadgeClass = 'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium'
const metaTagClass = 'rounded px-2 py-1 text-xs font-medium capitalize'
const sectionHeaderClass =
  'flex flex-col items-start gap-4 border-b bg-slate-50 px-4 py-6 md:flex-row md:items-center md:justify-between md:px-8'
const sectionTitleClass = 'font-sans m-0 text-2xl font-semibold text-slate-800'
const filtersClass =
  'flex flex-col flex-wrap gap-4 border-b bg-slate-50 px-4 py-6 md:flex-row md:px-8'
const filterGroupClass = 'flex flex-col gap-1 md:min-w-[150px]'
const filterLabelClass = 'text-sm font-medium text-gray-700'
const listClass = 'p-4 md:p-8'
const emptyClass = 'p-12 text-center text-lg text-slate-500'
const cardClass =
  'mb-4 rounded-lg border bg-white transition-all hover:border-slate-300 hover:shadow-md'
const cardHeaderClass =
  'flex flex-col items-start gap-4 px-6 pb-3 pt-6 md:flex-row md:items-start md:justify-between md:gap-0'
const cardTitleClass = 'font-sans m-0 mb-2 text-lg font-semibold text-slate-800'
const detailsClass = 'flex flex-wrap gap-4 text-sm text-gray-500'
const actionsClass =
  'flex flex-col flex-wrap gap-2 border-t border-slate-100 px-6 pb-6 pt-4 md:flex-row'

type FeedbackFilters = {
  status: string
  type: string
  priority: string
  page: number
}

type IssuesFilters = {
  status: string
  issueType: string
  page: number
}

type SubscriberFilters = {
  verified: string
  active: string
  page: number
}

type AdminPagination = {
  currentPage?: number
  totalPages?: number
  totalItems?: number
  hasPrevPage?: boolean
  hasNextPage?: boolean
  [key: string]: any
}

const Admin = () => {
  const navigate = useNavigate()
  const { user, logout, getAuthHeaders } = useAuth()
  const [activeTab, setActiveTab] = useState('feedback')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState([])
  const [dataIssues, setDataIssues] = useState([])
  const [feedbackPagination, setFeedbackPagination] = useState<AdminPagination>({})
  const [issuesPagination, setIssuesPagination] = useState<AdminPagination>({})
  const [subscribers, setSubscribers] = useState([])
  const [subsPagination, setSubsPagination] = useState<AdminPagination>({})
  const [subsStats, setSubsStats] = useState(null)

  // Filter states
  const [feedbackFilters, setFeedbackFilters] = useState<FeedbackFilters>({
    status: '',
    type: '',
    priority: '',
    page: 1,
  })

  const [issuesFilters, setIssuesFilters] = useState<IssuesFilters>({
    status: '',
    issueType: '',
    page: 1,
  })

  const [subsFilters, setSubsFilters] = useState<SubscriberFilters>({
    verified: '',
    active: '',
    page: 1,
  })

  // Handle logout
  const handleLogout = () => {
    logout()
    navigate('/mplads/login')
    toast.success('Logged out successfully')
  }

  // Fetch feedback data
  const fetchFeedback = useCallback(
    async (filters: FeedbackFilters = feedbackFilters) => {
      try {
        setLoading(true)
        const params = new URLSearchParams()

        Object.entries(filters).forEach(([key, value]) => {
          if (value !== '' && value !== undefined && value !== null) {
            params.append(key, String(value))
          }
        })

        const response = await fetch(`${API_BASE_URL}/feedback/all?${params.toString()}`, {
          headers: getAuthHeaders(),
        })
        const result = await response.json()

        if (result.success) {
          setFeedback(result.data)
          setFeedbackPagination(result.pagination)
        } else {
          toast.error('Failed to fetch feedback')
        }
      } catch (error) {
        console.error('Error fetching feedback:', error)
        toast.error('Failed to fetch feedback')
      } finally {
        setLoading(false)
      }
    },
    [feedbackFilters, getAuthHeaders]
  )

  // Fetch data issues
  const fetchDataIssues = useCallback(
    async (filters: IssuesFilters = issuesFilters) => {
      try {
        setLoading(true)
        const params = new URLSearchParams()

        Object.entries(filters).forEach(([key, value]) => {
          if (value !== '' && value !== undefined && value !== null) {
            params.append(key, String(value))
          }
        })

        const response = await fetch(`${API_BASE_URL}/feedback/data-issues?${params.toString()}`, {
          headers: getAuthHeaders(),
        })
        const result = await response.json()

        if (result.success) {
          setDataIssues(result.data)
          setIssuesPagination(result.pagination)
        } else {
          toast.error('Failed to fetch data issues')
        }
      } catch (error) {
        console.error('Error fetching data issues:', error)
        toast.error('Failed to fetch data issues')
      } finally {
        setLoading(false)
      }
    },
    [issuesFilters, getAuthHeaders]
  )

  // Update feedback status
  const updateFeedbackStatus = async (id, status) => {
    try {
      const response = await fetch(`${API_BASE_URL}/feedback/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ status }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Status updated successfully')
        fetchFeedback()
      } else {
        toast.error(result.message || 'Failed to update status')
      }
    } catch (error) {
      console.error('Error updating feedback status:', error)
      toast.error('Failed to update status')
    }
  }

  // Update data issue status
  const updateDataIssueStatus = async (id, status) => {
    try {
      const response = await fetch(`${API_BASE_URL}/feedback/data-issue/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ status }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Status updated successfully')
        fetchDataIssues()
      } else {
        toast.error(result.message || 'Failed to update status')
      }
    } catch (error) {
      console.error('Error updating data issue status:', error)
      toast.error('Failed to update status')
    }
  }

  const fetchSubscribers = useCallback(
    async (filters: SubscriberFilters = subsFilters) => {
      try {
        setLoading(true)
        const params = {
          page: filters.page,
          verified: filters.verified === '' ? undefined : filters.verified === 'true',
          active: filters.active === '' ? undefined : filters.active === 'true',
        }
        const res = await getSubscribers(params)
        setSubscribers(res?.subscribers || [])
        const p = res?.pagination || {}
        setSubsPagination({
          currentPage: p.page,
          totalPages: p.pages,
          totalItems: p.total,
          hasPrevPage: (p.page || 1) > 1,
          hasNextPage: (p.page || 1) < (p.pages || 1),
        })
        setSubsStats(res?.stats || null)
      } catch {
        // toast handled globally
      } finally {
        setLoading(false)
      }
    },
    [subsFilters]
  )

  // Delete feedback
  const deleteFeedback = async id => {
    if (
      !window.confirm(
        'Are you sure you want to delete this feedback? This action cannot be undone.'
      )
    ) {
      return
    }

    try {
      const response = await fetch(`${API_BASE_URL}/feedback/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Feedback deleted successfully')
        fetchFeedback()
      } else {
        toast.error(result.message || 'Failed to delete feedback')
      }
    } catch (error) {
      console.error('Error deleting feedback:', error)
      toast.error('Failed to delete feedback')
    }
  }

  // Delete data issue
  const deleteDataIssue = async id => {
    if (
      !window.confirm(
        'Are you sure you want to delete this data issue? This action cannot be undone.'
      )
    ) {
      return
    }

    try {
      const response = await fetch(`${API_BASE_URL}/feedback/data-issue/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Data issue deleted successfully')
        fetchDataIssues()
      } else {
        toast.error(result.message || 'Failed to delete data issue')
      }
    } catch (error) {
      console.error('Error deleting data issue:', error)
      toast.error('Failed to delete data issue')
    }
  }

  // Handle filter changes
  const handleFeedbackFilterChange = (key, value) => {
    const newFilters = { ...feedbackFilters, [key]: value, page: 1 }
    setFeedbackFilters(newFilters)
    fetchFeedback(newFilters)
  }

  const handleIssuesFilterChange = (key, value) => {
    const newFilters = { ...issuesFilters, [key]: value, page: 1 }
    setIssuesFilters(newFilters)
    fetchDataIssues(newFilters)
  }

  // Handle pagination
  const handleFeedbackPageChange = page => {
    const newFilters = { ...feedbackFilters, page }
    setFeedbackFilters(newFilters)
    fetchFeedback(newFilters)
  }

  const handleIssuesPageChange = page => {
    const newFilters = { ...issuesFilters, page }
    setIssuesFilters(newFilters)
    fetchDataIssues(newFilters)
  }

  const handleSubsFilterChange = (key, value) => {
    const newFilters = { ...subsFilters, [key]: value, page: 1 }
    setSubsFilters(newFilters)
    fetchSubscribers(newFilters)
  }

  const handleSubsPageChange = page => {
    const newFilters = { ...subsFilters, page }
    setSubsFilters(newFilters)
    fetchSubscribers(newFilters)
  }

  // Load data on component mount and tab change
  useEffect(() => {
    if (activeTab === 'feedback') {
      fetchFeedback()
    } else if (activeTab === 'data-issues') {
      fetchDataIssues()
    } else if (activeTab === 'subscribers') {
      fetchSubscribers()
    }
  }, [activeTab, fetchFeedback, fetchDataIssues, fetchSubscribers])

  // Status badge component
  const StatusBadge = ({ status, type = 'feedback' }) => {
    const getStatusConfig = () => {
      if (type === 'feedback') {
        switch (status) {
          case 'open':
            return {
              icon: <Clock className={iconSm} aria-hidden="true" />,
              className: 'status-open',
              label: 'Open',
            }
          case 'in_progress':
            return {
              icon: <Play className={iconSm} aria-hidden="true" />,
              className: 'status-progress',
              label: 'In Progress',
            }
          case 'resolved':
            return {
              icon: <Check className={iconSm} aria-hidden="true" />,
              className: 'status-resolved',
              label: 'Resolved',
            }
          case 'closed':
            return {
              icon: <X className={iconSm} aria-hidden="true" />,
              className: 'status-closed',
              label: 'Closed',
            }
          default:
            return {
              icon: <Clock className={iconSm} aria-hidden="true" />,
              className: 'status-open',
              label: status,
            }
        }
      } else {
        switch (status) {
          case 'reported':
            return {
              icon: <TriangleAlert className={iconSm} aria-hidden="true" />,
              className: 'status-reported',
              label: 'Reported',
            }
          case 'investigating':
            return {
              icon: <Play className={iconSm} aria-hidden="true" />,
              className: 'status-investigating',
              label: 'Investigating',
            }
          case 'fixed':
            return {
              icon: <Check className={iconSm} aria-hidden="true" />,
              className: 'status-fixed',
              label: 'Fixed',
            }
          case 'invalid':
            return {
              icon: <X className={iconSm} aria-hidden="true" />,
              className: 'status-invalid',
              label: 'Invalid',
            }
          default:
            return {
              icon: <TriangleAlert className={iconSm} aria-hidden="true" />,
              className: 'status-reported',
              label: status,
            }
        }
      }
    }

    const config = getStatusConfig()
    return (
      <span className={cn(statusBadgeClass, STATUS_CLASS[config.className])}>
        {config.icon}
        {config.label}
      </span>
    )
  }

  // Pagination component
  const Pagination = ({
    pagination,
    onPageChange,
  }: {
    pagination: AdminPagination
    onPageChange: (page: number) => void
  }) => {
    if (!pagination || pagination.totalPages <= 1) return null

    return (
      <div className="mt-8 border-t pt-4">
        <SharedPagination
          className="mt-0"
          page={pagination.currentPage || 1}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
        />
        <p className="num mt-2 text-center text-sm text-gray-500">{pagination.totalItems} total</p>
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-screen max-w-[1200px] bg-slate-50 px-2 py-4 md:px-4 md:py-8">
      <div className="mb-8">
        <div className="flex flex-col flex-wrap items-start gap-6 md:flex-row md:items-center md:justify-between md:gap-4">
          <div className="w-full text-center md:w-auto md:text-left">
            <h1 className="mb-2 text-[2rem] font-bold text-slate-800 md:text-[2.5rem]">
              Admin Dashboard
            </h1>
            <p className="text-lg text-slate-500">
              Manage feedback submissions and data issue reports
            </p>
          </div>
          <div className="flex w-full items-center justify-between gap-4 md:w-auto md:justify-start">
            <div className="flex flex-col items-start gap-1 md:items-end">
              <span className="text-sm font-semibold text-slate-800">
                {user?.name || user?.email}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                {user?.role}
              </span>
            </div>
            <Button onClick={handleLogout} className="gap-2" variant="ghost">
              <LogOut className={iconSm} aria-hidden="true" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      <div className="mb-8 flex flex-col justify-center gap-2 rounded-xl bg-white p-2 shadow-sm md:flex-row md:gap-0">
        <Button
          className={cn('gap-2', activeTab === 'feedback' && 'bg-muted text-foreground')}
          aria-pressed={activeTab === 'feedback'}
          onClick={() => setActiveTab('feedback')}
          variant="ghost"
        >
          <MessageSquare className={iconSm} aria-hidden="true" />
          Feedback ({feedbackPagination.totalItems || 0})
        </Button>
        <Button
          className={cn('gap-2', activeTab === 'data-issues' && 'bg-muted text-foreground')}
          aria-pressed={activeTab === 'data-issues'}
          onClick={() => setActiveTab('data-issues')}
          variant="ghost"
        >
          <TriangleAlert className={iconSm} aria-hidden="true" />
          Data Issues ({issuesPagination.totalItems || 0})
        </Button>
        <Button
          className={cn('gap-2', activeTab === 'subscribers' && 'bg-muted text-foreground')}
          aria-pressed={activeTab === 'subscribers'}
          onClick={() => setActiveTab('subscribers')}
          variant="ghost"
        >
          Subscribers ({subsPagination.totalItems || 0})
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        {activeTab === 'feedback' && (
          <div>
            <div className={sectionHeaderClass}>
              <h3 className={sectionTitleClass}>Feedback Submissions</h3>
              <Button
                onClick={() => fetchFeedback()}
                className="gap-2"
                disabled={loading}
                variant="outline"
              >
                <RefreshCw className={cn(iconSm, loading && 'animate-spin')} aria-hidden="true" />
                Refresh
              </Button>
            </div>

            {/* Feedback Filters */}
            <div className={filtersClass}>
              <div className={filterGroupClass}>
                <label htmlFor="feedback-status-filter" className={filterLabelClass}>
                  Status:
                </label>
                <NativeSelect
                  id="feedback-status-filter"
                  value={feedbackFilters.status}
                  onChange={e => handleFeedbackFilterChange('status', e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </NativeSelect>
              </div>

              <div className={filterGroupClass}>
                <label htmlFor="feedback-type-filter" className={filterLabelClass}>
                  Type:
                </label>
                <NativeSelect
                  id="feedback-type-filter"
                  value={feedbackFilters.type}
                  onChange={e => handleFeedbackFilterChange('type', e.target.value)}
                >
                  <option value="">All Types</option>
                  <option value="general">General</option>
                  <option value="bug">Bug</option>
                  <option value="feature_request">Feature Request</option>
                  <option value="data_issue">Data Issue</option>
                </NativeSelect>
              </div>

              <div className={filterGroupClass}>
                <label htmlFor="feedback-priority-filter" className={filterLabelClass}>
                  Priority:
                </label>
                <NativeSelect
                  id="feedback-priority-filter"
                  value={feedbackFilters.priority}
                  onChange={e => handleFeedbackFilterChange('priority', e.target.value)}
                >
                  <option value="">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </NativeSelect>
              </div>
            </div>

            {/* Feedback List */}
            <div className={listClass}>
              {loading && <div className={emptyClass}>Loading...</div>}
              {!loading && feedback.length === 0 && (
                <div className={emptyClass}>No feedback submissions found</div>
              )}
              {!loading && feedback.length > 0 && (
                <>
                  {feedback.map(item => (
                    <div key={item._id} className={cardClass}>
                      <div className={cardHeaderClass}>
                        <div>
                          <h4 className={cardTitleClass}>{item.title}</h4>
                          <div className="flex flex-wrap gap-3">
                            <span className={cn(metaTagClass, 'bg-blue-100 text-blue-800')}>
                              {item.type.replace('_', ' ')}
                            </span>
                            <span className={cn(metaTagClass, 'bg-gray-100 text-gray-700')}>
                              {item.category}
                            </span>
                            <span
                              className={cn(
                                metaTagClass,
                                'font-semibold',
                                PRIORITY_CLASS[item.priority]
                              )}
                            >
                              {item.priority}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <StatusBadge status={item.status} type="feedback" />
                        </div>
                      </div>

                      <div className="px-6 pb-4">
                        <p className="mb-4 leading-relaxed text-gray-700">{item.description}</p>
                        <div className={detailsClass}>
                          <span>Submitted: {new Date(item.createdAt).toLocaleDateString()}</span>
                          {item.contactEmail && <span>Contact: {item.contactEmail}</span>}
                        </div>
                      </div>

                      <div className={actionsClass}>
                        <Button
                          onClick={() => updateFeedbackStatus(item._id, 'in_progress')}
                          disabled={item.status === 'in_progress'}
                          variant="default"
                        >
                          Mark In Progress
                        </Button>
                        <Button
                          onClick={() => updateFeedbackStatus(item._id, 'resolved')}
                          disabled={item.status === 'resolved'}
                          variant="default"
                        >
                          Mark Resolved
                        </Button>
                        <Button
                          onClick={() => updateFeedbackStatus(item._id, 'closed')}
                          disabled={item.status === 'closed'}
                          variant="outline"
                        >
                          Close
                        </Button>
                        <Button
                          onClick={() => deleteFeedback(item._id)}
                          className="gap-2"
                          title="Delete feedback"
                          variant="destructive"
                        >
                          <Trash2 className={iconSm} aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Pagination
                    pagination={feedbackPagination}
                    onPageChange={handleFeedbackPageChange}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'data-issues' && (
          <div>
            <div className={sectionHeaderClass}>
              <h3 className={sectionTitleClass}>Data Issue Reports</h3>
              <Button
                onClick={() => fetchDataIssues()}
                className="gap-2"
                disabled={loading}
                variant="outline"
              >
                <RefreshCw className={cn(iconSm, loading && 'animate-spin')} aria-hidden="true" />
                Refresh
              </Button>
            </div>

            {/* Data Issues Filters */}
            <div className={filtersClass}>
              <div className={filterGroupClass}>
                <label htmlFor="issues-status-filter" className={filterLabelClass}>
                  Status:
                </label>
                <NativeSelect
                  id="issues-status-filter"
                  value={issuesFilters.status}
                  onChange={e => handleIssuesFilterChange('status', e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="reported">Reported</option>
                  <option value="investigating">Investigating</option>
                  <option value="fixed">Fixed</option>
                  <option value="invalid">Invalid</option>
                </NativeSelect>
              </div>

              <div className={filterGroupClass}>
                <label htmlFor="issues-type-filter" className={filterLabelClass}>
                  Issue Type:
                </label>
                <NativeSelect
                  id="issues-type-filter"
                  value={issuesFilters.issueType}
                  onChange={e => handleIssuesFilterChange('issueType', e.target.value)}
                >
                  <option value="">All Types</option>
                  <option value="incorrect_data">Incorrect Data</option>
                  <option value="missing_data">Missing Data</option>
                  <option value="outdated_data">Outdated Data</option>
                </NativeSelect>
              </div>
            </div>

            {/* Data Issues List */}
            <div className={listClass}>
              {loading && <div className={emptyClass}>Loading...</div>}
              {!loading && dataIssues.length === 0 && (
                <div className={emptyClass}>No data issues found</div>
              )}
              {!loading && dataIssues.length > 0 && (
                <>
                  {dataIssues.map(item => (
                    <div key={item._id} className={cardClass}>
                      <div className={cardHeaderClass}>
                        <div>
                          <h4 className={cardTitleClass}>
                            {item.issueType.replace('_', ' ')} - {item.mpName || 'General'}
                          </h4>
                          <div className="flex flex-wrap gap-3">
                            <span className={cn(metaTagClass, 'bg-sky-100 text-sky-900')}>
                              {item.location || 'No location'}
                            </span>
                            {item.workId && (
                              <span className={cn(metaTagClass, 'bg-sky-50 text-sky-700')}>
                                Work ID: {item.workId}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <StatusBadge status={item.status} type="issue" />
                        </div>
                      </div>

                      <div className="px-6 pb-4">
                        <p className="mb-4 leading-relaxed text-gray-700">{item.description}</p>
                        <div className={detailsClass}>
                          <span>Reported: {new Date(item.createdAt).toLocaleDateString()}</span>
                          {item.contactEmail && <span>Contact: {item.contactEmail}</span>}
                          {item.expectedValue && <span>Expected: {item.expectedValue}</span>}
                          {item.actualValue && <span>Actual: {item.actualValue}</span>}
                        </div>
                      </div>

                      <div className={actionsClass}>
                        <Button
                          onClick={() => updateDataIssueStatus(item._id, 'investigating')}
                          disabled={item.status === 'investigating'}
                          variant="default"
                        >
                          Mark Investigating
                        </Button>
                        <Button
                          onClick={() => updateDataIssueStatus(item._id, 'fixed')}
                          disabled={item.status === 'fixed'}
                          variant="default"
                        >
                          Mark Fixed
                        </Button>
                        <Button
                          onClick={() => updateDataIssueStatus(item._id, 'invalid')}
                          disabled={item.status === 'invalid'}
                          variant="outline"
                        >
                          Mark Invalid
                        </Button>
                        <Button
                          onClick={() => deleteDataIssue(item._id)}
                          className="gap-2"
                          title="Delete data issue"
                          variant="destructive"
                        >
                          <Trash2 className={iconSm} aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Pagination pagination={issuesPagination} onPageChange={handleIssuesPageChange} />
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'subscribers' && (
          <div>
            <div className={sectionHeaderClass}>
              <h3 className={sectionTitleClass}>Mailing List Subscribers</h3>
              <Button
                onClick={() => fetchSubscribers()}
                className="gap-2"
                disabled={loading}
                variant="outline"
              >
                <RefreshCw className={cn(iconSm, loading && 'animate-spin')} aria-hidden="true" />
                Refresh
              </Button>
            </div>

            <div className={filtersClass}>
              <div className={filterGroupClass}>
                <label htmlFor="subs-verified-filter" className={filterLabelClass}>
                  Verified:
                </label>
                <NativeSelect
                  id="subs-verified-filter"
                  value={subsFilters.verified}
                  onChange={e => handleSubsFilterChange('verified', e.target.value)}
                >
                  <option value="">All</option>
                  <option value="true">Verified</option>
                  <option value="false">Unverified</option>
                </NativeSelect>
              </div>
              <div className={filterGroupClass}>
                <label htmlFor="subs-active-filter" className={filterLabelClass}>
                  Active:
                </label>
                <NativeSelect
                  id="subs-active-filter"
                  value={subsFilters.active}
                  onChange={e => handleSubsFilterChange('active', e.target.value)}
                >
                  <option value="">All</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </NativeSelect>
              </div>
            </div>

            {subsStats && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 pt-4 text-sm text-gray-700 md:px-8">
                <div>Total: {subsStats.total}</div>
                <div>Verified: {subsStats.verified}</div>
                <div>Unverified: {subsStats.unverified}</div>
                <div>Active: {subsStats.active}</div>
                <div>Pending: {subsStats.pending_verification}</div>
                <div>Unsubscribed: {subsStats.unsubscribed}</div>
              </div>
            )}

            <div className={listClass}>
              {loading && <div className={emptyClass}>Loading...</div>}
              {!loading && subscribers.length === 0 && (
                <div className={emptyClass}>No subscribers found</div>
              )}
              {!loading && subscribers.length > 0 && (
                <>
                  {subscribers.map(s => (
                    <div key={s._id || s.email} className={cardClass}>
                      <div className={cardHeaderClass}>
                        <div>
                          <h4 className={cardTitleClass}>{s.email}</h4>
                          <div className="flex flex-wrap gap-3">
                            <span className={cn(metaTagClass, 'bg-blue-100 text-blue-800')}>
                              Subscribed:{' '}
                              {s.subscribedAt ? new Date(s.subscribedAt).toLocaleDateString() : '-'}
                            </span>
                            {s.verifiedAt && (
                              <span className={cn(metaTagClass, 'bg-gray-100 text-gray-700')}>
                                Verified: {new Date(s.verifiedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span
                            className={cn(
                              statusBadgeClass,
                              STATUS_CLASS[s.isVerified ? 'status-resolved' : 'status-open']
                            )}
                          >
                            {s.isVerified ? (
                              <Check className={iconSm} aria-hidden="true" />
                            ) : (
                              <Clock className={iconSm} aria-hidden="true" />
                            )}
                            {s.isVerified ? 'Verified' : 'Pending'}
                          </span>
                          <span
                            className={cn(
                              statusBadgeClass,
                              STATUS_CLASS[s.isActive ? 'status-progress' : 'status-closed']
                            )}
                          >
                            {s.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                      <div className="px-6 pb-4">
                        <div className={detailsClass}>
                          {s.ipAddress && <span>IP: {s.ipAddress}</span>}
                          {s.source && <span>Source: {s.source}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                  <Pagination pagination={subsPagination} onPageChange={handleSubsPageChange} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Admin
