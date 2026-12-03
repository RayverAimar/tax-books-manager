import { describe, it, expect, vi } from 'vitest';

vi.mock('echarts-for-react', () => ({
  default: () => <div data-testid="chart" />
}));

import { render, screen, fireEvent } from '@testing-library/react';
import { YearlyAnalysis } from '../YearlyAnalysisSection';

const monthlyData = Array.from({ length: 12 }, (_, i) => ({
  month: `${i + 1}`.padStart(2, '0'),
  sales: i === 0 ? 1000 : 0,
  purchases: i === 0 ? 400 : 0,
  salesCount: i === 0 ? 10 : 0,
  purchasesCount: i === 0 ? 4 : 0,
  salesVat: i === 0 ? 180 : 0,
  purchasesVat: i === 0 ? 72 : 0,
  salesBI: i === 0 ? 820 : 0,
  purchasesBI: i === 0 ? 328 : 0
}));

const renderAnalysis = () =>
  render(
    <YearlyAnalysis
      year={2025}
      yearlyData={monthlyData}
      yearlyTotals={{ totalSales: 1000, totalPurchases: 400, totalSalesVat: 180, totalPurchasesVat: 72 }}
      highlight={0}
      salesDeclared={[true, ...Array(11).fill(false)]}
    />
  );

describe('YearlyAnalysis', () => {
  it('muestra totales anuales, gráfico y tabla mensual', () => {
    renderAnalysis();
    expect(screen.getByText('Ventas Totales')).toBeInTheDocument();
    expect(screen.getByText('Débito Fiscal')).toBeInTheDocument();
    expect(screen.getByTestId('chart')).toBeInTheDocument();
    expect(screen.getByText('Enero').closest('tr')).toHaveTextContent('1,000.00');
    expect(screen.getByText('Enero').closest('tr')).toHaveTextContent('Declarado');
    expect(screen.getByText('Febrero').closest('tr')).toHaveTextContent('—');
  });

  it('alterna entre ventas y compras en las métricas del gráfico', () => {
    renderAnalysis();
    expect(screen.getByText('Análisis de Ventas 2025')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Compras' }), { button: 0 });
    fireEvent.click(screen.getByRole('tab', { name: 'Compras' }));
    expect(screen.getByText('Análisis de Compras 2025')).toBeInTheDocument();
    expect(screen.getByText('Base Imponible Gravada DG - Compras')).toBeInTheDocument();
  });
});
