import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { FilterProvider } from './contexts/FilterContext'
import { AuthProvider } from './contexts/AuthContext'
import ErrorBoundary from './components/common/ErrorBoundary'
import ProtectedRoute from './components/common/ProtectedRoute'
import RouteAnalytics from './components/common/RouteAnalytics'
import ScrollToTop from './components/common/ScrollToTop'
import Layout from './components/MPLADS/components/Layout/Layout'
import { Spinner } from './components/common/page'
import { Skeleton } from './components/ui/skeleton'
import { GUIDES } from './content/guides.js'

const Home = lazy(() => import('./components/Home'))
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'))
const TermsOfService = lazy(() => import('./components/TermsOfService'))
const FAQ = lazy(() => import('./components/FAQ'))
const AboutUs = lazy(() => import('./components/AboutUs'))
const Dashboard = lazy(() => import('./components/MPLADS/pages/Dashboard'))
const TrackArea = lazy(() => import('./components/MPLADS/pages/TrackArea'))
const Compare = lazy(() => import('./components/MPLADS/pages/Compare'))
const Report = lazy(() => import('./components/MPLADS/pages/Report'))
const SearchResults = lazy(() => import('./components/MPLADS/pages/SearchResults'))
const StateList = lazy(() => import('./components/MPLADS/pages/StateList'))
const StateDetail = lazy(() => import('./components/MPLADS/pages/StateDetail'))
const MPList = lazy(() => import('./components/MPLADS/pages/MPList'))
const MPDetail = lazy(() => import('./components/MPLADS/pages/MPDetail'))
const GuidePage = lazy(() => import('./components/MPLADS/pages/GuidePage'))
const Admin = lazy(() => import('./components/MPLADS/pages/Admin'))
const Login = lazy(() => import('./components/MPLADS/pages/Login'))
const EmailVerification = lazy(() => import('./components/EmailVerification'))
const UnsubscribeSuccess = lazy(() => import('./components/UnsubscribeSuccess'))
const NotFound = lazy(() => import('./components/NotFound'))

// While a page's code loads: a centred spinner for the site pages, and a
// dashboard-shaped skeleton inside the MPLADS layout.
const RouteFallback = () => (
  <div
    className="flex min-h-[55vh] items-center justify-center"
    role="status"
    aria-busy="true"
    aria-live="polite"
  >
    <Spinner className="h-6 w-6" />
    <span className="sr-only">Loading…</span>
  </div>
)

const MpladsRouteFallback = () => (
  <div
    className="mx-auto min-h-[75vh] w-full max-w-[1120px] px-4 py-8"
    aria-busy="true"
    aria-live="polite"
  >
    <Skeleton className="mb-4 h-8 w-[min(280px,65vw)] rounded-lg" />
    <Skeleton className="mb-6 h-24 w-full rounded-lg" />
    <div className="grid gap-4 md:grid-cols-3">
      <Skeleton className="min-h-32 rounded-lg" />
      <Skeleton className="min-h-32 rounded-lg" />
      <Skeleton className="min-h-32 rounded-lg" />
    </div>
  </div>
)

const withRouteFallback = (element: ReactNode, variant?: 'mplads') => (
  <Suspense fallback={variant === 'mplads' ? <MpladsRouteFallback /> : <RouteFallback />}>
    {element}
  </Suspense>
)

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <div className="min-h-screen w-full bg-background text-foreground">
            <RouteAnalytics />
            <ScrollToTop />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#363636',
                  color: '#fff',
                },
              }}
            />
            <Routes>
              <Route path="/" element={withRouteFallback(<Home />)} />
              <Route path="/privacy-policy" element={withRouteFallback(<PrivacyPolicy />)} />
              <Route path="/terms-of-service" element={withRouteFallback(<TermsOfService />)} />
              <Route path="/faq" element={withRouteFallback(<FAQ />)} />
              <Route path="/about-us" element={withRouteFallback(<AboutUs />)} />
              <Route path="/verify-email" element={withRouteFallback(<EmailVerification />)} />
              <Route
                path="/unsubscribe/:token"
                element={withRouteFallback(<UnsubscribeSuccess />)}
              />
              <Route
                path="/unsubscribe-success"
                element={withRouteFallback(<UnsubscribeSuccess />)}
              />
              <Route path="/login" element={withRouteFallback(<Login />)} />

              {/* MPLADS Routes */}
              <Route
                path="/mplads"
                element={
                  <FilterProvider>
                    <Layout />
                  </FilterProvider>
                }
              >
                <Route index element={withRouteFallback(<Dashboard />, 'mplads')} />
                <Route path="dashboard" element={withRouteFallback(<Dashboard />, 'mplads')} />
                <Route path="track-area" element={withRouteFallback(<TrackArea />, 'mplads')} />
                <Route path="compare" element={withRouteFallback(<Compare />, 'mplads')} />
                <Route path="report" element={withRouteFallback(<Report />, 'mplads')} />
                <Route path="search" element={withRouteFallback(<SearchResults />, 'mplads')} />
                <Route path="states" element={withRouteFallback(<StateList />, 'mplads')} />
                <Route
                  path="states/:stateId"
                  element={withRouteFallback(<StateDetail />, 'mplads')}
                />
                <Route path="mps" element={withRouteFallback(<MPList />, 'mplads')} />
                <Route path="mps/:mpId" element={withRouteFallback(<MPDetail />, 'mplads')} />
                {GUIDES.map(guide => (
                  <Route
                    key={guide.path}
                    path={guide.path.replace('/mplads/', '')}
                    element={withRouteFallback(<GuidePage path={guide.path} />, 'mplads')}
                  />
                ))}
                <Route
                  path="admin"
                  element={withRouteFallback(
                    <ProtectedRoute requireAdmin={true}>
                      <Admin />
                    </ProtectedRoute>,
                    'mplads'
                  )}
                />
              </Route>

              {/* All other routes show Not Found */}
              <Route path="*" element={withRouteFallback(<NotFound />)} />
            </Routes>
          </div>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
