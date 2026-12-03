import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { cn } from '@/shared/lib/utils';
import { useShell } from './ShellContext';
import { formatCount, formatShortcut } from './format';

interface PeriodStepperProps {
  value: string | null;
  onChange: (code: string) => void;
  book?: 'sales' | 'purchases';
  disabled?: boolean;
}

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function PeriodStepper({ value, onChange, book, disabled }: PeriodStepperProps) {
  const { periods } = useShell();
  const [open, setOpen] = useState(false);
  const all = useMemo(() => PeriodUtils.getAvailablePeriods(), []);
  const index = value ? all.findIndex((p) => p.code === value) : -1;
  const [year, setYear] = useState(() => Number(value?.slice(0, 4) ?? all[0]?.year));

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; declared: boolean }>();
    const sources = book ? [periods[book]] : [periods.sales, periods.purchases];
    for (const list of sources) {
      for (const p of list) {
        if (!p.hasData) continue;
        const prev = map.get(p.code);
        map.set(p.code, {
          count: (prev?.count ?? 0) + (p.recordCount ?? 0),
          declared: (prev?.declared ?? true) && Boolean(p.declared)
        });
      }
    }
    return map;
  }, [periods, book]);

  const years = [...new Set(all.map((p) => p.year))].sort();
  const older = index >= 0 && index < all.length - 1 ? all[index + 1] : null;
  const newer = index > 0 ? all[index - 1] : null;

  return (
    <div data-tour="period" className="inline-flex h-[26px] items-stretch rounded-ctl bg-control shadow-control">
      <button
        type="button"
        className="flex items-center px-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
        disabled={disabled || !older}
        onClick={() => older && onChange(older.code)}
        title={`Periodo anterior (${formatShortcut('[')})`}
        aria-label="Periodo anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next && value) setYear(Number(value.slice(0, 4)));
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className="flex items-center gap-1.5 whitespace-nowrap border-x border-rule px-2.5 font-medium"
          >
            <Calendar className="h-3.5 w-3.5" />
            {value ? PeriodUtils.formatPeriodLabel(value) : 'Elegir periodo'}
            <ChevronDown className="h-3.5 w-3.5 text-faint" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[300px] p-2"
          align="center"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-current="date"]')?.focus();
          }}
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <button
              type="button"
              className="rounded-item p-1 text-muted-foreground hover:bg-foreground/5 disabled:opacity-30"
              disabled={year <= years[0]}
              onClick={() => setYear((y) => y - 1)}
              aria-label="Año anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-semibold">{year}</span>
            <button
              type="button"
              className="rounded-item p-1 text-muted-foreground hover:bg-foreground/5 disabled:opacity-30"
              disabled={year >= years[years.length - 1]}
              onClick={() => setYear((y) => y + 1)}
              aria-label="Año siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {SHORT_MONTHS.map((label, i) => {
              const code = `${year}${String(i + 1).padStart(2, '0')}`;
              const available = all.some((p) => p.code === code);
              const stat = stats.get(code);
              return (
                <button
                  key={code}
                  type="button"
                  disabled={!available}
                  aria-current={code === value ? 'date' : undefined}
                  onClick={() => {
                    onChange(code);
                    setOpen(false);
                  }}
                  className={cn(
                    `flex flex-col items-start rounded-ctl px-2 py-1.5 text-left hover:bg-foreground/5
                    disabled:opacity-35`,
                    code === value && 'bg-primary text-primary-foreground hover:bg-primary'
                  )}
                >
                  <span className="flex items-center gap-1 font-medium">
                    {label}
                    {stat?.declared && <CheckCircle2 className="h-3 w-3" aria-label="Declarado" />}
                  </span>
                  <span className={cn('text-2xs', code === value ? 'opacity-80' : 'text-muted-foreground')}>
                    {stat ? formatCount(stat.count) : 'Sin datos'}
                  </span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
      <button
        type="button"
        className="flex items-center px-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
        disabled={disabled || !newer}
        onClick={() => newer && onChange(newer.code)}
        title={`Periodo siguiente (${formatShortcut(']')})`}
        aria-label="Periodo siguiente"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
