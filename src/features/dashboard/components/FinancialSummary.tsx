import { Card } from '@/shared/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select';
import { formatAmount } from '@/shared/components/shell/format';
import { cn } from '@/shared/lib/utils';

interface Trend {
  value: number;
  percentage: number;
  isPositive: boolean;
}

interface Metrics {
  total: number;
  vat: number;
  max: number;
  trend?: Trend;
  vatTrend?: Trend;
  maxTrend?: Trend;
}

interface FinancialSummaryProps {
  periodLabel: string;
  comparisonLabel: string;
  comparisonOffset: number;
  onComparisonOffsetChange: (value: string) => void;
  salesMetrics: Metrics;
  purchasesMetrics: Metrics;
}

interface Row {
  name: string;
  caption: string;
  current: number;
  trend?: Trend;
}

const OFFSETS = [1, 2, 3, 6, 12];
const offsetText = (offset: number) => (offset === 1 ? '1 mes atrás' : `${offset} meses atrás`);

const Amount = ({ value, muted }: { value: number; muted?: boolean }) => (
  <span className={cn(value === 0 ? 'text-faint' : muted && 'text-muted-foreground')}>{formatAmount(value)}</span>
);

function Variation({ row }: { row: Row }) {
  const { trend, current } = row;
  if (!trend || current - trend.value === 0) return <span className="text-faint">—</span>;
  const up = trend.value >= 0;
  return (
    <span
      className={cn(trend.value === 0 ? 'text-muted-foreground' : trend.isPositive ? 'text-pos' : 'text-destructive')}
    >
      {up ? '▲' : '▼'} {up ? '+' : '-'}
      {Math.abs(trend.percentage).toFixed(1)}%
    </span>
  );
}

export function FinancialSummary({
  periodLabel,
  comparisonLabel,
  comparisonOffset,
  onComparisonOffsetChange,
  salesMetrics: s,
  purchasesMetrics: p
}: FinancialSummaryProps) {
  // For purchases a rise is not good news, so the semantic flips.
  const flip = (trend?: Trend) => (trend ? { ...trend, isPositive: !trend.isPositive } : undefined);
  const rows: Row[] = [
    {
      name: 'Total Ventas',
      caption: s.total > 0 ? 'Ingresos totales' : 'Sin actividad reciente',
      current: s.total,
      trend: s.trend
    },
    { name: 'IGV Ventas', caption: 'IGV cobrado', current: s.vat, trend: s.vatTrend },
    { name: 'Max Venta', caption: 'Mayor transacción', current: s.max, trend: s.maxTrend },
    {
      name: 'Total Compras',
      caption: p.total > 0 ? 'Importe total' : 'Sin actividad reciente',
      current: p.total,
      trend: flip(p.trend)
    },
    { name: 'IGV Compras', caption: 'IGV pagado', current: p.vat, trend: flip(p.vatTrend) },
    { name: 'Max Compra', caption: 'Mayor transacción', current: p.max, trend: flip(p.maxTrend) }
  ];

  return (
    <Card>
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <h3 className="mr-auto text-sm font-semibold">Resumen Financiero</h3>
        <span className="text-xs text-muted-foreground">Comparar con:</span>
        <Select value={comparisonOffset.toString()} onValueChange={onComparisonOffsetChange}>
          <SelectTrigger className="w-[140px]" aria-label="Comparar con">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OFFSETS.map((offset) => (
              <SelectItem key={offset} value={offset.toString()}>
                {offsetText(offset)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <table className="w-full tabular-nums">
        <thead>
          <tr className="text-right text-xs font-normal text-muted-foreground">
            <th className="px-4 py-2 text-left font-normal" />
            <th className="px-4 py-2 font-normal">{periodLabel}</th>
            <th className="px-4 py-2 font-normal">{comparisonLabel}</th>
            <th className="px-4 py-2 font-normal">vs {offsetText(comparisonOffset)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-rule text-right">
              <td className="px-4 py-2 text-left">
                {row.name}
                <span className="block text-2xs text-faint">{row.caption}</span>
              </td>
              <td className="px-4 py-2">
                <Amount value={row.current} />
              </td>
              <td className="px-4 py-2">
                <Amount value={row.trend ? row.current - row.trend.value : 0} muted />
              </td>
              <td className="px-4 py-2">
                <Variation row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
