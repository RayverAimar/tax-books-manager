import React from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface AppMarkProps {
  className?: string;
}

export const AppMark: React.FC<AppMarkProps> = ({ className }) => (
  <div className={cn('flex shrink-0 items-center justify-center rounded-[22%] bg-primary text-white', className)}>
    <BookOpen className="h-1/2 w-1/2" strokeWidth={1.75} />
  </div>
);
