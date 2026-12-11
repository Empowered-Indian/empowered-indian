import { Link } from 'react-router-dom'
import Seo from './common/Seo'
import SiteHeader from './common/SiteHeader'
import { Button } from '@/components/ui/button'

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Seo
        title="Page not found"
        description="Sorry, the page you are looking for doesn't exist or has been moved."
        noindex
      />
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[560px] rounded-xl border bg-card px-6 py-10 text-center sm:px-12 sm:py-14">
          <p className="m-0 font-display text-[5rem] font-semibold leading-none text-muted-foreground sm:text-[7rem]">
            404
          </p>
          <h1 className="mb-0 mt-4 font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
            Page Not Found
          </h1>
          <p className="mx-0 mb-7 mt-4 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">
            Sorry, the page you are looking for doesn't exist or has been moved.
          </p>
          <Button asChild>
            <Link to="/" className="no-underline">
              Go Back Home
            </Link>
          </Button>
        </div>
      </main>
    </div>
  )
}

export default NotFound
