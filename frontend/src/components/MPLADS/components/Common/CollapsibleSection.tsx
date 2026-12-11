import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'

import { cn } from '@/lib/utils'

type CollapsibleSectionProps = {
  title: ReactNode
  /** One-line description under the title. */
  subtitle?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  /** Optional small icon before the title (16px, muted). */
  icon?: ReactNode
  /** Buttons on the right of the header; they do not toggle the section. */
  headerActions?: ReactNode
  className?: string
  id?: string
}

const ITEM = 'section'

// A titled card whose body can be collapsed. The header is compact (title, one-line
// description, chevron) so the content, not the header, takes the space.
const CollapsibleSection = ({
  title,
  subtitle = null,
  children,
  defaultOpen = true,
  icon = null,
  headerActions = null,
  className,
  id,
}: CollapsibleSectionProps) => {
  const [value, setValue] = useState(defaultOpen ? ITEM : '')
  const timers = useRef<number[]>([])

  // Charts measure their container when they mount; when a section opens, nudge them to
  // re-measure once the open animation has finished.
  const handleChange = useCallback((next: string) => {
    setValue(next)
    if (next !== ITEM) return
    timers.current.forEach(t => window.clearTimeout(t))
    timers.current = [0, 250].map(delay =>
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), delay)
    )
  }, [])

  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), [])

  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      value={value}
      onValueChange={handleChange}
      className={cn('min-w-0', className)}
      id={id}
    >
      <AccordionPrimitive.Item value={ITEM} className="rounded-xl border bg-card">
        <AccordionPrimitive.Header className="flex items-center gap-2 font-sans">
          <AccordionPrimitive.Trigger className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-2 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                {icon && (
                  <span
                    className="text-muted-foreground [&>svg]:h-4 [&>svg]:w-4"
                    aria-hidden="true"
                  >
                    {icon}
                  </span>
                )}
                <span className="font-sans text-base font-semibold leading-6 text-foreground">
                  {title}
                </span>
              </span>
              {subtitle && (
                <span className="block text-sm font-normal leading-5 text-muted-foreground">
                  {subtitle}
                </span>
              )}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
            />
          </AccordionPrimitive.Trigger>
          {headerActions && (
            <div className="flex shrink-0 items-center gap-2 pr-3">{headerActions}</div>
          )}
        </AccordionPrimitive.Header>
        <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
          <div className="border-t p-4 sm:p-5">{children}</div>
        </AccordionPrimitive.Content>
      </AccordionPrimitive.Item>
    </AccordionPrimitive.Root>
  )
}

export default CollapsibleSection
