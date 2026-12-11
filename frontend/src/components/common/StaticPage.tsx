import * as React from 'react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'

// Shared layout for the text pages (About, FAQ, Privacy, Terms): site top bar,
// a narrow reading column with "Back to Home" and an upright serif title, then
// the site footer.

/** Quiet text link used for "← Back to Home" / "← Return to Home". */
export const BACK_LINK =
  'inline-block text-[0.8125rem] font-medium tracking-[0.05em] text-muted-foreground no-underline transition-colors hover:text-foreground'

/** Plain link inside running text. */
export const TEXT_LINK = 'font-medium text-primary no-underline hover:underline'

/**
 * Styles for a block of long-form text: h2 / h3 / p / ul > li that are direct
 * children of the element this class is put on (usually a <section>).
 */
export const PROSE = cn(
  'mb-10 last:mb-0',
  '[&>h2]:mb-4 [&>h2]:font-display [&>h2]:text-2xl [&>h2]:font-semibold [&>h2]:leading-snug [&>h2]:text-foreground',
  '[&>h3]:mb-3 [&>h3]:mt-5 [&>h3]:font-sans [&>h3]:text-base [&>h3]:font-semibold [&>h3]:leading-snug [&>h3]:text-foreground',
  '[&>p]:mb-4 [&>p]:text-[0.9375rem] [&>p]:leading-[1.7] [&>p]:text-muted-foreground',
  '[&>ul]:my-3 [&>ul]:list-none [&>ul]:p-0',
  '[&>ul>li]:relative [&>ul>li]:mb-2 [&>ul>li]:pl-5 [&>ul>li]:text-[0.9375rem] [&>ul>li]:leading-relaxed [&>ul>li]:text-muted-foreground',
  "[&>ul>li]:before:absolute [&>ul>li]:before:left-0 [&>ul>li]:before:top-[0.7rem] [&>ul>li]:before:h-0.5 [&>ul>li]:before:w-1.5 [&>ul>li]:before:bg-amber-500 [&>ul>li]:before:content-['']",
  '[&>p>a]:font-medium [&>p>a]:text-primary [&>p>a]:no-underline [&>p>a:hover]:underline',
  '[&>ul>li>a]:font-medium [&>ul>li>a]:text-primary [&>ul>li>a]:no-underline [&>ul>li>a:hover]:underline'
)

/** "Last updated: …" line under the title of the legal pages. */
export const LastUpdated = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-8 border-b pb-5 text-[0.8125rem] tracking-[0.03em] text-muted-foreground [&_strong]:font-semibold">
    {children}
  </p>
)

type StaticPageProps = {
  title: React.ReactNode
  children: React.ReactNode
  className?: string
}

export const StaticPage = ({ title, children, className }: StaticPageProps) => (
  <div className="flex min-h-screen flex-col bg-background">
    <SiteHeader />
    <div
      className={cn(
        'mx-auto w-full max-w-[820px] flex-1 px-4 pb-12 pt-8 sm:px-8 sm:pb-16 sm:pt-12',
        className
      )}
    >
      <header className="mb-8 sm:mb-10">
        <Link to="/" className={cn(BACK_LINK, 'mb-5')}>
          ← Back to Home
        </Link>
        <h1 className="font-display text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
          {title}
        </h1>
      </header>
      <main className="text-left text-foreground">{children}</main>
    </div>
    <SiteFooter />
  </div>
)

export default StaticPage
