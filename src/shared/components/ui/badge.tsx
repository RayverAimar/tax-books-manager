import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/shared/lib/utils';

const badgeVariants = cva(
  [
    'inline-flex h-[18px] items-center gap-1 whitespace-nowrap rounded-item border px-1.5 text-2xs font-medium',
    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2'
  ],
  {
    variants: {
      variant: {
        default: 'border-transparent bg-tint text-tint-foreground',
        secondary: 'border-transparent bg-muted text-muted-foreground',
        destructive: 'border-transparent bg-neg-bg text-destructive',
        warning: 'border-transparent bg-warn-bg text-warn',
        outline: 'text-foreground'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
