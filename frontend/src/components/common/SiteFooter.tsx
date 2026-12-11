import { Link } from 'react-router-dom'
import { Github, Twitter, Mail, Heart } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SiteFooterProps {
  extraInfo?: string
  className?: string
  showFaq?: boolean
}

// Breakpoints mirror the previous footer exactly: one column up to 640px,
// two columns up to 1024px (brand centred across both), three columns above.
const ACCENT = 'text-[hsl(38_92%_32%)]'
const TEXT = 'text-[hsl(215_25%_27%)]'

const SOCIAL_LINK = cn(
  'flex h-[38px] w-[38px] items-center justify-center rounded-none border bg-white no-underline transition-all',
  'hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-white hover:shadow-[0_4px_12px_hsla(221.2,83.2%,53.3%,0.2)]',
  'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
  TEXT
)

const LINK = cn(
  'inline-block text-sm font-normal no-underline transition-colors motion-reduce:transition-none',
  TEXT,
  'hover:text-[hsl(38_92%_32%)]'
)

const HEADING = cn(
  'mb-6 font-sans text-[0.6875rem] font-semibold uppercase leading-tight tracking-[0.12em]',
  ACCENT
)

const SiteFooter = ({ extraInfo, className = '', showFaq = true }: SiteFooterProps) => {
  const currentYear = new Date().getFullYear()

  return (
    <footer className={cn('site-footer mt-auto border-t bg-[#f8fafc] p-0 font-sans', className)}>
      <div className="mx-auto max-w-[1200px] px-6 text-left min-[641px]:px-8">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 gap-8 pb-8 pt-12 min-[641px]:grid-cols-2 min-[641px]:gap-10 min-[641px]:pb-12 min-[641px]:pt-20 min-[1025px]:grid-cols-[2fr_1fr_1fr] min-[1025px]:gap-12">
          {/* Brand Column */}
          <div className="text-center min-[641px]:col-span-2 min-[1025px]:col-span-1 min-[1025px]:max-w-[280px] min-[1025px]:text-left">
            <Link to="/" className="group mb-5 inline-block no-underline">
              <span className="font-display text-[1.75rem] font-semibold italic text-foreground transition-colors group-hover:text-[hsl(38_92%_32%)]">
                Empowered Indian
              </span>
            </Link>
            <p
              className={cn(
                'mx-auto mb-7 max-w-[320px] text-sm font-normal leading-[1.7] min-[641px]:max-w-[420px] min-[1025px]:mx-0 min-[1025px]:max-w-none',
                TEXT
              )}
            >
              Making government data accessible, understandable, and actionable for every citizen.
            </p>
            <div className="flex justify-center gap-2 min-[1025px]:justify-start">
              <a
                href="https://twitter.com/empaboroshan"
                target="_blank"
                rel="noopener noreferrer"
                className={SOCIAL_LINK}
                aria-label="Twitter"
              >
                <Twitter size={18} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/empowered-indian"
                target="_blank"
                rel="noopener noreferrer"
                className={SOCIAL_LINK}
                aria-label="GitHub"
              >
                <Github size={18} aria-hidden="true" />
              </a>
              <a
                href="mailto:contact@empoweredindian.in"
                className={SOCIAL_LINK}
                aria-label="Email"
              >
                <Mail size={18} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col text-center min-[641px]:text-left">
            <h2 className={HEADING}>Platform</h2>
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
              <li>
                <Link to="/mplads" className={LINK}>
                  MPLADS Dashboard
                </Link>
              </li>
              <li>
                <Link to="/mplads/states" className={LINK}>
                  Browse States
                </Link>
              </li>
              <li>
                <Link to="/mplads/mps" className={LINK}>
                  Browse MPs
                </Link>
              </li>
              <li>
                <Link to="/mplads/compare" className={LINK}>
                  Compare MPs
                </Link>
              </li>
            </ul>
          </div>

          {/* Company Links */}
          <div className="flex flex-col text-center min-[641px]:text-left">
            <h2 className={HEADING}>Company</h2>
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
              <li>
                <Link to="/about-us" className={LINK}>
                  About Us
                </Link>
              </li>
              {showFaq && (
                <li>
                  <Link to="/faq" className={LINK}>
                    FAQ
                  </Link>
                </li>
              )}
              <li>
                <Link to="/privacy-policy" className={LINK}>
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-of-service" className={LINK}>
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {extraInfo && (
          <p className={cn('m-0 border-t py-4 text-center text-[0.8125rem]', TEXT)}>{extraInfo}</p>
        )}

        {/* Bottom Bar */}
        <div className="flex flex-col items-center gap-3 border-t py-6 text-center min-[641px]:flex-row min-[641px]:justify-between min-[641px]:text-left">
          <p className={cn('m-0 text-[0.8125rem] font-normal', TEXT)}>
            © {currentYear} Empowered Indian. All rights reserved.
          </p>
          <p className={cn('m-0 flex items-center gap-1.5 text-[0.8125rem] font-normal', TEXT)}>
            Made with <Heart size={14} className="text-[hsl(0_84.2%_60.2%)]" aria-label="love" />{' '}
            for India
          </p>
        </div>
      </div>
    </footer>
  )
}

export default SiteFooter
