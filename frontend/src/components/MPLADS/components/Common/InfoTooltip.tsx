import type { ReactNode } from 'react'
import { Info } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

type InfoTooltipProps = {
  content: ReactNode
  icon?: ReactNode
  position?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  /** Accessible name for the trigger, e.g. "What is fund utilization?" */
  label?: string
  // Legacy props, kept so existing callers still compile.
  size?: string
  usePortal?: boolean
}

// The one "more information" tooltip: a small muted info icon next to a label.
const InfoTooltip = ({
  content,
  icon,
  position = 'top',
  className,
  label = 'More information',
}: InfoTooltipProps) => (
  <TooltipProvider delayDuration={200}>
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground',
            className
          )}
        >
          {icon ?? <Info className="h-4 w-4" aria-hidden="true" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side={position} sideOffset={5} className="max-w-[260px] text-sm">
        {content}
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
)

export default InfoTooltip
