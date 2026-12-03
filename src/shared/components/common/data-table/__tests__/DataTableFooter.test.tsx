import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Column } from '@tanstack/react-table';
import { DataTableFooter } from '../DataTableFooter';

function columns(specs: { id: string; numeric?: boolean }[]) {
  return specs.map(({ id, numeric }) => ({
    id,
    columnDef: { meta: { numeric } },
    getSize: () => 80
  })) as unknown as Column<unknown, unknown>[];
}

function renderFooter(totals?: Record<string, number>) {
  return render(
    <table>
      <DataTableFooter
        columns={columns([{ id: 'select' }, { id: 'series' }, { id: 'name' }, { id: 'amount', numeric: true }])}
        pins={new Map()}
        totals={totals}
      />
    </table>
  );
}

describe('DataTableFooter', () => {
  it('muestra Totales y el total de cada importe', () => {
    renderFooter({ amount: 1500 });
    expect(screen.getByText('Totales')).toBeInTheDocument();
    expect(screen.getByText('1,500.00')).toBeInTheDocument();
  });

  it('deja vacías las columnas sin total', () => {
    const { container } = renderFooter({ amount: 0 });
    expect(container.querySelector('tfoot')?.textContent).toBe('Totales');
  });
});
