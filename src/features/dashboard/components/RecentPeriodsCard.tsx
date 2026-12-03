import { Card } from '@/shared/components/ui/card';
import { formatCount } from '@/shared/components/shell/format';
import { PeriodUtils, type AvailablePeriod } from '@/core/domain/entities/period.entity';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { DeclaredTag } from './DeclaredTag';

interface RecentPeriodsCardProps {
  periods: Record<InvoiceType, AvailablePeriod[]>;
  onPeriodClick: (code: string, book: InvoiceType) => void;
}

const BOOKS: Array<{ type: InvoiceType; title: string }> = [
  { type: 'sales', title: 'Registro de Ventas' },
  { type: 'purchases', title: 'Registro de Compras' }
];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pad = (n: number) => String(n).padStart(2, '0');

function formatModified(value?: Date) {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RecentPeriodsCard({ periods, onPeriodClick }: RecentPeriodsCardProps) {
  return (
    <Card>
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Periodos recientes</h3>
        <p className="text-xs text-muted-foreground">Últimos periodos con información registrada</p>
      </div>
      <div className="grid grid-cols-2 gap-x-2 p-2 min-[1440px]:grid-cols-1">
        {BOOKS.map(({ type, title }) => {
          const recent = periods[type].filter((p) => p.hasData).slice(0, 4);
          return (
            <div key={type} className="pb-1">
              <div className="px-2 pb-1 pt-2 text-2xs font-semibold text-muted-foreground">{title}</div>
              {recent.length === 0 && <div className="px-2 py-1.5 text-xs text-faint">Sin periodos con datos</div>}
              {recent.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => onPeriodClick(p.code, type)}
                  className="flex w-full items-center gap-2 rounded-item px-2 py-1.5 text-left transition-colors
                    duration-100 hover:bg-accent"
                >
                  <span className="mr-auto">
                    {PeriodUtils.formatPeriodLabel(p.code)}
                    <span className="block text-2xs text-faint">{formatCount(p.recordCount ?? 0)} registros</span>
                  </span>
                  <span className="text-2xs text-faint">{formatModified(p.lastModified)}</span>
                  <DeclaredTag declared={p.declared} sireCheck={p.sireCheck} />
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
