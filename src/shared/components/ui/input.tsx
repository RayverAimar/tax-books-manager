import * as React from 'react';

import { cn } from '@/shared/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          `flex h-[26px] w-full rounded-ctl bg-control px-2 text-sm shadow-control file:border-0 file:bg-transparent
          file:text-sm file:font-medium file:text-foreground placeholder:text-faint focus-visible:outline-none
          focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-[invalid=true]:ring-[3px]
          aria-[invalid=true]:ring-destructive/25 disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-muted
          read-only:text-muted-foreground`,
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
