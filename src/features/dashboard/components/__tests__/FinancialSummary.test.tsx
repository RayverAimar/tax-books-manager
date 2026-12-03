import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FinancialSummary } from '../FinancialSummary';

const trend = (value: number, percentage: number) => ({ value, percentage, isPositive: value >= 0 });

const renderSummary = (props: Partial<React.ComponentProps<typeof FinancialSummary>> = {}) =>
  render(
    <FinancialSummary
      periodLabel="Octubre 2025"
      comparisonLabel="Septiembre 2025"
      comparisonOffset={1}
      onComparisonOffsetChange={vi.fn()}
      salesMetrics={{ total: 1000, vat: 180, max: 500 }}
      purchasesMetrics={{ total: 700, vat: 126, max: 300 }}
      {...props}
    />
  );

const rowOf = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;

describe('FinancialSummary', () => {
  it('cada fila muestra su propio valor: IGV y mayor transacción', () => {
    renderSummary();
    expect(rowOf('IGV Ventas')).toHaveTextContent('180.00');
    expect(rowOf('Max Venta')).toHaveTextContent('500.00');
    expect(rowOf('IGV Compras')).toHaveTextContent('126.00');
    expect(rowOf('Max Compra')).toHaveTextContent('300.00');
  });

  it('"Sin actividad reciente" si el total es 0', () => {
    renderSummary({ salesMetrics: { total: 0, vat: 0, max: 0 }, purchasesMetrics: { total: 0, vat: 0, max: 0 } });
    expect(screen.getAllByText('Sin actividad reciente')).toHaveLength(2);
  });

  it('muestra el periodo de comparación y la variación', () => {
    renderSummary({
      comparisonOffset: 3,
      salesMetrics: { total: 1000, vat: 180, max: 500, trend: trend(100, 11.1) },
      purchasesMetrics: { total: 700, vat: 126, max: 300, trend: trend(100, 16.7) }
    });
    expect(screen.getByText('Septiembre 2025')).toBeInTheDocument();
    expect(screen.getByText('vs 3 meses atrás')).toBeInTheDocument();
    expect(rowOf('Total Ventas')).toHaveTextContent('▲ +11.1%');
    expect(rowOf('Total Ventas')).toHaveTextContent('900.00');
  });

  it('en compras una subida no es buena noticia', () => {
    renderSummary({
      salesMetrics: { total: 1000, vat: 180, max: 500, trend: trend(100, 11.1) },
      purchasesMetrics: { total: 700, vat: 126, max: 300, trend: trend(100, 16.7) }
    });
    expect(rowOf('Total Ventas').querySelector('.text-pos')).not.toBeNull();
    expect(rowOf('Total Compras').querySelector('.text-destructive')).not.toBeNull();
  });
});
