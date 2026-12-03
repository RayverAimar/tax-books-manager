import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface EmptyStateViewProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  tone?: 'default' | 'destructive';
  spinning?: boolean;
  className?: string;
}

export function EmptyStateView({
  icon: Icon,
  title,
  description,
  children,
  tone = 'default',
  spinning = false,
  className
}: EmptyStateViewProps) {
  return (
    <div className={cn('flex h-full min-h-0 flex-1 items-center justify-center p-6', className)}>
      <div className="flex max-w-[380px] flex-col items-center text-center">
        <Icon
          className={cn(
            'mb-3 h-9 w-9',
            tone === 'destructive' ? 'text-destructive' : 'text-muted-foreground',
            spinning && 'animate-spin'
          )}
          strokeWidth={1.5}
        />
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        {children && <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
