import { describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SortingState, Updater } from '@tanstack/react-table';
import { DataTable } from '../DataTable';
import { buildInvoiceColumns } from '../invoice-columns';
import { formatFieldValue, describeFieldValue, fieldOf } from '../invoice-fields';

describe('buildInvoiceColumns', () => {
  it('pone serie y número primero, fijos', () => {
    const columns = buildInvoiceColumns('sales', () => 100);
    expect(columns.slice(0, 2).map((c) => c.id)).toEqual(['voucherSeries', 'voucherNumber']);
    expect((columns[0].meta as { pinned: boolean }).pinned).toBe(true);
  });

  it('coloca % IGV justo antes del IGV', () => {
    const ids = buildInvoiceColumns('purchases', () => 100).map((c) => c.id);
    expect(ids.indexOf('vatPercentage')).toBe(ids.indexOf('vatAmountTaxed') - 1);
  });
});

describe('encabezado ordenable', () => {
  function renderHeader(sorting: SortingState) {
    const onSortingChange = vi.fn();
    render(
      <DataTable
        columns={buildInvoiceColumns('sales', () => 100)}
        rows={[]}
        rowsStart={0}
        rowCount={0}
        onVisibleRangeChange={vi.fn()}
        queryKey="q"
        sorting={sorting}
        onSortingChange={onSortingChange}
        rowSelection={{}}
        onRowSelectionChange={vi.fn()}
        onSelectAll={vi.fn()}
      />
    );
    const next = () => {
      const updater = onSortingChange.mock.calls[onSortingChange.mock.calls.length - 1][0] as Updater<SortingState>;
      return typeof updater === 'function' ? updater(sorting) : updater;
    };
    return { button: screen.getByRole('button', { name: 'Total CP' }), next };
  }

  it('el clic ordena de menor a mayor, luego de mayor a menor y luego quita el orden', () => {
    let header = renderHeader([]);
    fireEvent.click(header.button);
    expect(header.next()).toEqual([{ id: 'totalAmount', desc: false }]);
    cleanup();

    header = renderHeader([{ id: 'totalAmount', desc: false }]);
    expect(header.button.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(header.button);
    expect(header.next()).toEqual([{ id: 'totalAmount', desc: true }]);
    cleanup();

    header = renderHeader([{ id: 'totalAmount', desc: true }]);
    expect(header.button.closest('th')).toHaveAttribute('aria-sort', 'descending');
    fireEvent.click(header.button);
    expect(header.next()).toEqual([]);
  });

  it('el encabezado no muestra un tooltip encima del título', () => {
    const { button } = renderHeader([]);
    expect(button).not.toHaveAttribute('title');
    expect(button.closest('th')).not.toHaveAttribute('title');
  });

  it('las columnas que verifican el IGV llevan su resalte', () => {
    const tones = Object.fromEntries(
      buildInvoiceColumns('sales', () => 100).map((c) => [c.id, (c.meta as { keyColumn: string | null }).keyColumn])
    );
    expect(tones).toMatchObject({ taxableBase: 'key', vatAmount: 'key', totalAmount: 'key', vatPercentage: 'strong' });
    expect(tones.ruc).toBeNull();
  });
});

describe('formato de campos', () => {
  it('importes con separador de miles y dos decimales', () => {
    expect(formatFieldValue(fieldOf('sales', 'totalAmount')!, 1234.5)).toBe('1,234.50');
  });

  it('el tipo de comprobante lleva su nombre SUNAT', () => {
    expect(describeFieldValue(fieldOf('sales', 'voucherType')!, '03')).toBe('03 · Boleta de venta');
  });
});
