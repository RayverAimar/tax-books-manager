import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { AppMark } from './AppMark';

interface StepSidebarProps {
  steps: string[];
  current: number;
}

export const StepSidebar: React.FC<StepSidebarProps> = ({ steps, current }) => (
  <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-sidebar p-3">
    <div className="flex items-center gap-2.5 px-2 py-1">
      <AppMark className="h-9 w-9" />
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-tight">Libros Electrónicos</p>
        <p className="text-2xs leading-tight text-muted-foreground">Registro de Ventas y Compras</p>
      </div>
    </div>

    <ol className="mt-5 space-y-0.5">
      {steps.map((label, i) => {
        const done = i + 1 < current;
        const active = i + 1 === current;
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex h-[30px] items-center gap-2.5 rounded-ctl px-2 text-sm',
              active ? 'bg-nav-active font-medium' : 'text-muted-foreground'
            )}
          >
            <span
              className={cn(
                'flex h-[18px] w-[18px] items-center justify-center rounded-full border',
                done ? 'border-primary bg-primary text-white' : active ? 'border-primary' : 'border-border'
              )}
            >
              {done && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            {label}
          </li>
        );
      })}
    </ol>

    <p className="mt-auto px-2 text-2xs text-muted-foreground">Datos guardados solo en este equipo</p>
  </aside>
);
