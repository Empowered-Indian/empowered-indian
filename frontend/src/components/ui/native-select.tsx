import * as React from 'react'
import { ChevronDown } from 'lucide-react'

import { cn } from '@/lib/utils'

// A native <select> that matches <Input> and <SelectTrigger> exactly (h-10,
// rounded-md, 1px border). Native keeps the phone's own picker and allows an
// empty "All" value, which the Radix Select does not.
const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  React.ComponentProps<'select'> & { containerClassName?: string }
>(({ className, containerClassName, children, ...props }, ref) => (
  <div className={cn('relative', containerClassName)}>
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full appearance-none rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"
    />
  </div>
))
NativeSelect.displayName = 'NativeSelect'

export { NativeSelect }
