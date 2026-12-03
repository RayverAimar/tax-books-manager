import { AlertTriangle, Trash2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export function AppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="14" className="fill-primary" />
      <path d="M14 18h16a4 4 0 0 1 4 4v26a4 4 0 0 0-4-4H14z" className="fill-primary-foreground" opacity=".95" />
      <path d="M50 18H34v30a4 4 0 0 1 4-4h12z" className="fill-primary-foreground" opacity=".78" />
      <path
        d="M18 25h11M18 30h11M18 35h8M38 25h8M38 30h8M38 35h6"
        className="stroke-primary"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AlertAppIcon({ badge = 'warn' }: { badge?: 'warn' | 'trash' }) {
  const BadgeIcon = badge === 'trash' ? Trash2 : AlertTriangle;
  return (
    <div className="relative mx-auto h-14 w-14" aria-hidden="true">
      <AppIcon className="h-full w-full" />
      <span
        className={cn(
          'absolute -bottom-1 -right-1 flex h-[22px] w-[22px] items-center justify-center rounded-full',
          'border-2 border-popover text-white',
          badge === 'trash' ? 'bg-destructive' : 'bg-[#f5a524]'
        )}
      >
        <BadgeIcon className="h-3 w-3" strokeWidth={2.5} />
      </span>
    </div>
  );
}
