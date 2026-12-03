import { useState } from 'react';
import { Card } from '@/shared/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { formatAmount, formatCount, formatSoles } from '@/shared/components/shell/format';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { cn } from '@/shared/lib/utils';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { DeclaredTag } from './DeclaredTag';
import { YearlyChart } from './YearlyChart';
import type { MonthlyData, YearlyTotals } from './yearly.types';

interface YearlyAnalysisProps {
  year: number;
  yearlyData: MonthlyData[];
  yearlyTotals: YearlyTotals;
  /** Month (0-11) painted in the accent color. */
  highlight: number | null;
  salesDeclared: boolean[];
}

const BOOK_TITLE: Record<InvoiceType, string> = { sales: 'Ventas', purchases: 'Compras' };
const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

const METRICS: Record<InvoiceType, Array<{ label: string; key: keyof MonthlyData; isCount?: boolean }>> = {
  sales: [
    { label: 'Total CP', key: 'sales' },
    { label: 'Base Imponible Gravada', key: 'salesBI' },
    { label: 'IGV/IPM', key: 'salesVat' },
    { label: 'Registros', key: 'salesCount', isCount: true }
  ],
  purchases: [
    { label: 'Total CP', key: 'purchases' },
    { label: 'Base Imponible Gravada DG', key: 'purchasesBI' },
    { label: 'IGV/IPM DG', key: 'purchasesVat' },
    { label: 'Registros', key: 'purchasesCount', isCount: true }
  ]
};

const sumOf = (data: MonthlyData[], key: keyof MonthlyData) => data.reduce((acc, month) => acc + Number(month[key]), 0);

function Kpi({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-base font-semibold">{formatSoles(value)}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{caption}</div>
    </div>
  );
}

const Cell = ({ value, count }: { value: number; count?: boolean }) => (
  <td className={cn('px-3 py-1 text-right', value === 0 && 'text-faint')}>
    {count ? formatCount(value) : formatAmount(value)}
  </td>
);

export function YearlyAnalysis({ year, yearlyData, yearlyTotals, highlight, salesDeclared }: YearlyAnalysisProps) {
  const [book, setBook] = useState<InvoiceType>('sales');
  const [metricIndex, setMetricIndex] = useState(0);
  const metrics = METRICS[book];
  const metric = metrics[metricIndex];
  const currentCode = PeriodUtils.getCurrentPeriodCode();
  const values = Array.from({ length: 12 }, (_, i) => Number(yearlyData[i]?.[metric.key] ?? 0));
  const debit = yearlyTotals.totalSalesVat;
  const credit = yearlyTotals.totalPurchasesVat;

  return (
    <div className="flex flex-col gap-4">
      <Card className="grid grid-cols-4 divide-x">
        <Kpi label="Ventas Totales" value={yearlyTotals.totalSales} caption={`Año ${year}`} />
        <Kpi label="Débito Fiscal" value={debit} caption="IGV por cobrar" />
        <Kpi label="Compras Totales" value={yearlyTotals.totalPurchases} caption={`Año ${year}`} />
        <Kpi label="Crédito Fiscal" value={credit} caption="IGV a favor" />
      </Card>

      <Card>
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <h3 className="mr-auto text-sm font-semibold">
            Análisis de {BOOK_TITLE[book]} {year}
          </h3>
          {highlight !== null && (
            <span className="text-xs text-muted-foreground">{MONTH_NAMES[highlight]} resaltado</span>
          )}
          <Tabs value={book} onValueChange={(next) => setBook(next as InvoiceType)}>
            <TabsList>
              <TabsTrigger value="sales">Ventas</TabsTrigger>
              <TabsTrigger value="purchases">Compras</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="grid grid-cols-4 border-b">
          {metrics.map((m, i) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetricIndex(i)}
              aria-pressed={i === metricIndex}
              className={cn(
                'border-b-2 px-4 py-2.5 text-left hover:bg-accent/50',
                i === metricIndex ? 'border-primary' : 'border-transparent'
              )}
            >
              <span className="block text-xs text-muted-foreground">
                {m.label} - {BOOK_TITLE[book]}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {m.isCount ? formatCount(sumOf(yearlyData, m.key)) : formatSoles(sumOf(yearlyData, m.key))}
              </span>
            </button>
          ))}
        </div>
        <div className="px-4 pb-2 pt-1">
          <YearlyChart values={values} highlight={highlight} isCount={Boolean(metric.isCount)} />
        </div>
      </Card>

      <Card>
        <div className="flex items-center border-b px-4 py-3">
          <h3 className="mr-auto text-sm font-semibold">Resumen Anual de Ventas y Compras {year}</h3>
          <span className="text-xs text-muted-foreground">Importes en soles</span>
        </div>
        <table className="w-full tabular-nums">
          <thead>
            <tr className="text-right text-xs text-muted-foreground">
              {[
                'Mes',
                'Total CP ventas',
                'Débito fiscal',
                'Total CP compras',
                'Crédito fiscal',
                'IGV por pagar',
                'Reg. ventas',
                'Reg. compras',
                'Ventas'
              ].map((h, i) => (
                <th key={h} className={cn('px-3 py-1.5 font-normal', (i === 0 || i === 8) && 'text-left')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MONTH_NAMES.map((name, i) => {
              const m = yearlyData[i];
              const empty = !m || (m.salesCount === 0 && m.purchasesCount === 0);
              const code = `${year}${String(i + 1).padStart(2, '0')}`;
              return (
                <tr key={name} className={cn('border-t border-rule', i === highlight && 'bg-sel-row')}>
                  <td className="px-3 py-1">
                    {name}
                    {code === currentCode && <span className="text-faint"> (en curso)</span>}
                  </td>
                  {empty ? (
                    <>
                      {Array.from({ length: 7 }, (_, k) => (
                        <td key={k} className="px-3 py-1 text-right text-faint">
                          —
                        </td>
                      ))}
                      <td />
                    </>
                  ) : (
                    <>
                      <Cell value={m.sales} />
                      <Cell value={m.salesVat} />
                      <Cell value={m.purchases} />
                      <Cell value={m.purchasesVat} />
                      <Cell value={m.salesVat - m.purchasesVat} />
                      <Cell value={m.salesCount} count />
                      <Cell value={m.purchasesCount} count />
                      <td className="px-3 py-1">
                        <DeclaredTag declared={salesDeclared[i]} />
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t font-semibold">
              <td className="px-3 py-1.5">Total {year}</td>
              <Cell value={yearlyTotals.totalSales} />
              <Cell value={debit} />
              <Cell value={yearlyTotals.totalPurchases} />
              <Cell value={credit} />
              <Cell value={debit - credit} />
              <Cell value={sumOf(yearlyData, 'salesCount')} count />
              <Cell value={sumOf(yearlyData, 'purchasesCount')} count />
              <td />
            </tr>
          </tfoot>
        </table>
      </Card>
    </div>
  );
}
