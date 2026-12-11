import { Link, NavLink } from 'react-router-dom'

import { cn } from '@/lib/utils'

const LINKS = [
  { to: '/mplads', label: 'MPLADS' },
  { to: '/about-us', label: 'About' },
  { to: '/faq', label: 'FAQ' },
]

type SiteHeaderProps = {
  /** "overlay" sits transparently on top of the landing-page hero. */
  variant?: 'default' | 'overlay'
  className?: string
}

// Simple top bar for the site's own pages (landing, About, FAQ, legal, 404…).
// The MPLADS section has its own navigation.
const SiteHeader = ({ variant = 'default', className }: SiteHeaderProps) => (
  <header
    className={cn(
      variant === 'overlay'
        ? 'absolute inset-x-0 top-0 z-20'
        : 'sticky top-0 z-40 border-b bg-background/95 backdrop-blur',
      className
    )}
  >
    <nav
      aria-label="Site"
      className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-8"
    >
      <Link
        to="/"
        className="inline-flex min-h-10 items-center whitespace-nowrap font-display text-xl font-semibold leading-none text-foreground no-underline sm:text-2xl"
      >
        Empowered Indian
      </Link>
      <ul className="m-0 flex list-none items-center gap-0.5 p-0 sm:gap-1">
        {LINKS.map(link => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 text-sm font-medium no-underline transition-colors hover:bg-muted hover:text-foreground sm:px-3',
                  isActive ? 'text-foreground' : 'text-muted-foreground'
                )
              }
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  </header>
)

export default SiteHeader
