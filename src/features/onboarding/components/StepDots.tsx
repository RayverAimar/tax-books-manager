import React from 'react';
import { cn } from '@/shared/lib/utils';

interface StepDotsProps {
  count: number;
  current: number;
}

export const StepDots: React.FC<StepDotsProps> = ({ count, current }) => (
  <div className="flex items-center gap-1.5" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <span
        key={i}
        className={cn(
          'h-1 rounded-full transition-all duration-150',
          i + 1 === current ? 'w-[18px] bg-primary' : 'w-1 bg-border'
        )}
      />
    ))}
  </div>
);
