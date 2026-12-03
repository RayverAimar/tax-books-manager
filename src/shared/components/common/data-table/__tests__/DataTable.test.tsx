import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { DataTable } from '../DataTable';
import type { ColumnDef } from '@tanstack/react-table';

interface Row {
  id: number;
  name: string;
  amount: number;
}

const columns: ColumnDef<Row, unknown>[] = [
  { id: 'id', accessorKey: 'id', header: 'N°' },
  { id: 'name', accessorKey: 'name', header: 'Nombre' },
  { id: 'amount', accessorKey: 'amount', header: 'Monto', meta: { numeric: true } }
];

function rowsFrom(start: number, count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({ id: start + i + 1, name: `Fila ${start + i + 1}`, amount: i }));
}

function renderTable(props: Partial<ComponentProps<typeof DataTable<Row, unknown>>> = {}) {
  const rows = props.rows ?? rowsFrom(0, 1);
  const handlers = {
    onVisibleRangeChange: vi.fn(),
    onSortingChange: vi.fn(),
    onRowSelectionChange: vi.fn(),
    onSelectAll: vi.fn()
  };
  const view = render(
    <DataTable<Row, unknown>
      columns={columns}
      rows={rows}
      rowsStart={0}
      rowCount={rows.length}
      queryKey="q"
      sorting={[]}
      rowSelection={{}}
      {...handlers}
      {...props}
    />
  );
  return { ...view, ...handlers };
}

describe('DataTable', () => {
  it('renderiza headers y filas', () => {
    renderTable({ rows: [{ id: 1, name: 'A', amount: 100 }] });
    expect(screen.getByText('Nombre')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('sin filas muestra que no hay resultados', () => {
    renderTable({ rows: [], rowCount: 0 });
    expect(screen.getByText(/No se encontraron resultados/)).toBeInTheDocument();
  });

  it('muestra los totales que llegan de SQL en el pie', () => {
    renderTable({ rows: rowsFrom(0, 2), rowCount: 50000, totals: { amount: 1234.5 } });
    expect(screen.getByText('Totales')).toBeInTheDocument();
    expect(screen.getByText('1,234.50')).toBeInTheDocument();
  });

  it('oculta las columnas apagadas', () => {
    renderTable({ rows: [{ id: 1, name: 'A', amount: 100 }], columnVisibility: { name: false } });
    expect(screen.queryByText('Nombre')).toBeNull();
    expect(screen.getByText('Monto')).toBeInTheDocument();
  });

  it('al hacer clic en una fila la abre con su posición en el resultado', () => {
    const onRowActivate = vi.fn();
    renderTable({ rows: rowsFrom(0, 3), onRowActivate });
    fireEvent.click(screen.getByText('Fila 2'));
    expect(onRowActivate).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }), 1);
  });

  it('marca la fila abierta en el inspector', () => {
    renderTable({ rows: rowsFrom(0, 3), activeRowId: 3 });
    expect(screen.getByText('Fila 3').closest('tr')).toHaveAttribute('aria-current', 'true');
  });

  it('un valor que no es número no llega a guardarse', async () => {
    const onCellEdit = vi.fn().mockResolvedValue(undefined);
    const typed: ColumnDef<Row, unknown>[] = [
      { id: 'amount', accessorKey: 'amount', header: 'Monto', meta: { dataType: 'float', numeric: true } }
    ];
    renderTable({ columns: typed, rows: [{ id: 1, name: 'A', amount: 100 }], onCellEdit });
    fireEvent.doubleClick(screen.getByText('100'));
    const input = screen.getByDisplayValue('100');
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.queryByDisplayValue('abc')).toBeNull());
    expect(onCellEdit).not.toHaveBeenCalled();
  });

  it('antes de medir el contenedor pinta solo una ventana de filas y la pide', () => {
    const { container, onVisibleRangeChange } = renderTable({ rows: rowsFrom(0, 200), rowCount: 50000 });
    expect(container.querySelectorAll('tbody tr').length).toBeLessThanOrEqual(60);
    expect(screen.getByText('Fila 1')).toBeInTheDocument();
    expect(onVisibleRangeChange).toHaveBeenCalledWith(0, 59);
  });

  it('las filas que aún no llegaron se reservan vacías', () => {
    const { container } = renderTable({ rows: rowsFrom(500, 200), rowsStart: 500, rowCount: 50000 });
    expect(container.querySelectorAll('tbody tr[aria-busy="true"]').length).toBeGreaterThan(0);
    expect(screen.queryByText('Fila 1')).toBeNull();
  });

  it('el checkbox del encabezado pide seleccionar todo el resultado', () => {
    const { onSelectAll } = renderTable({ rows: rowsFrom(0, 2), rowCount: 50000 });
    fireEvent.click(screen.getByLabelText('Seleccionar todo'));
    expect(onSelectAll).toHaveBeenCalled();
  });

  it('con todo seleccionado, el encabezado limpia la selección', () => {
    const { onRowSelectionChange, onSelectAll } = renderTable({
      rows: rowsFrom(0, 2),
      rowCount: 2,
      rowSelection: { '1': true, '2': true }
    });
    fireEvent.click(screen.getByLabelText('Seleccionar todo'));
    expect(onRowSelectionChange).toHaveBeenCalledWith({});
    expect(onSelectAll).not.toHaveBeenCalled();
  });

  it('al salir de la celda guarda lo escrito, como en Excel', async () => {
    const onCellEdit = vi.fn().mockResolvedValue(undefined);
    renderTable({ rows: [{ id: 1, name: 'A', amount: 100 }], onCellEdit });
    fireEvent.doubleClick(screen.getByText('A'));
    const input = screen.getByDisplayValue('A');
    fireEvent.change(input, { target: { value: 'B' } });
    fireEvent.blur(input);
    await waitFor(() => expect(onCellEdit).toHaveBeenCalledWith(1, 'name', 'B'));
  });

  it('si el valor se rechaza al salir, la celda vuelve a su valor', async () => {
    const onCellEdit = vi.fn().mockRejectedValue(new Error('rechazado'));
    renderTable({ rows: [{ id: 1, name: 'A', amount: 100 }], onCellEdit });
    fireEvent.doubleClick(screen.getByText('A'));
    const input = screen.getByDisplayValue('A');
    fireEvent.change(input, { target: { value: 'X|Y' } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.queryByDisplayValue('X|Y')).toBeNull());
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('con Enter, un rechazo deja la celda abierta para corregir', async () => {
    const onCellEdit = vi.fn().mockRejectedValue(new Error('rechazado'));
    renderTable({ rows: [{ id: 1, name: 'A', amount: 100 }], onCellEdit });
    fireEvent.doubleClick(screen.getByText('A'));
    const input = screen.getByDisplayValue('A');
    fireEvent.change(input, { target: { value: 'X|Y' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onCellEdit).toHaveBeenCalled());
    expect(screen.getByDisplayValue('X|Y')).toBeInTheDocument();
  });

  it('Inicio y Fin mueven el cursor dentro de la celda en edición', () => {
    renderTable({ rows: [{ id: 1, name: 'ABC', amount: 100 }], onCellEdit: vi.fn() });
    fireEvent.doubleClick(screen.getByText('ABC'));
    const input = screen.getByDisplayValue('ABC') as HTMLInputElement;
    input.setSelectionRange(1, 1);
    expect(fireEvent.keyDown(input, { key: 'End' })).toBe(false);
    expect(input.selectionStart).toBe(3);
    fireEvent.keyDown(input, { key: 'Home' });
    expect(input.selectionEnd).toBe(0);
    expect(screen.getByDisplayValue('ABC')).toBeInTheDocument();
  });

  it('marca las celdas inválidas con el motivo de SUNAT', () => {
    renderTable({
      rows: [{ id: 1, name: 'A', amount: 100 }],
      cellIssues: new Map([[1, new Map([['name', 'No puede tener "|"']])]])
    });
    const cell = screen.getByText('A').closest('td');
    expect(cell).toHaveAttribute('aria-invalid', 'true');
    expect(cell).toHaveAttribute('title', 'No puede tener "|"');
  });

  it('el clic derecho en una fila abre su menú con la celda pulsada', async () => {
    const rowMenu = vi.fn(() => <button type="button">Opción</button>);
    renderTable({ rows: rowsFrom(0, 3), rowMenu, onCellEdit: vi.fn() });
    const cell = screen.getByText('Fila 2');
    expect(fireEvent.contextMenu(cell)).toBe(false);
    expect(await screen.findByText('Opción')).toBeInTheDocument();
    expect(rowMenu).toHaveBeenCalledWith(
      expect.objectContaining({ row: expect.objectContaining({ id: 2 }), index: 1, columnId: 'name' })
    );
  });

  it('"Editar celda" del menú abre el editor de la celda pulsada', async () => {
    renderTable({
      rows: [{ id: 1, name: 'A', amount: 100 }],
      onCellEdit: vi.fn(),
      rowMenu: ({ editCell }) => (
        <button type="button" onClick={() => editCell?.()}>
          Editar celda
        </button>
      )
    });
    fireEvent.contextMenu(screen.getByText('A'));
    fireEvent.click(await screen.findByText('Editar celda'));
    expect(screen.getByDisplayValue('A')).toBeInTheDocument();
  });

  it('en la casilla no hay celda que editar', async () => {
    const rowMenu = vi.fn(() => null);
    renderTable({ rows: rowsFrom(0, 1), rowMenu, onCellEdit: vi.fn() });
    fireEvent.contextMenu(screen.getByLabelText('Seleccionar fila').closest('td')!);
    await waitFor(() => expect(rowMenu).toHaveBeenCalledWith(expect.objectContaining({ editCell: null })));
  });

  it('doble clic en la casilla abre el detalle de la fila sin editar', () => {
    const onRowOpen = vi.fn();
    const onCellEdit = vi.fn();
    renderTable({ rows: rowsFrom(0, 3), onRowOpen, onCellEdit });
    const gutter = screen.getAllByLabelText('Seleccionar fila')[2].closest('td')!;
    fireEvent.doubleClick(gutter);
    expect(onRowOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }), 2);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('Enter o Espacio sobre la tabla abre el detalle de la fila activa', () => {
    const onRowOpen = vi.fn();
    renderTable({ rows: rowsFrom(0, 3), activeRowId: 2, onRowOpen });
    const table = screen.getByTestId('data-table-scroll');
    fireEvent.keyDown(table, { key: 'Enter' });
    fireEvent.keyDown(table, { key: ' ' });
    expect(onRowOpen).toHaveBeenCalledTimes(2);
    expect(onRowOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }), 1);
  });

  it('Enter con una sola fila marcada abre esa fila', () => {
    const onRowOpen = vi.fn();
    renderTable({ rows: rowsFrom(0, 3), rowSelection: { '3': true }, onRowOpen });
    fireEvent.keyDown(screen.getByTestId('data-table-scroll'), { key: 'Enter' });
    expect(onRowOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }), 2);
  });

  it('Espacio en la casilla marca la fila en vez de abrirla', () => {
    const onRowOpen = vi.fn();
    renderTable({ rows: rowsFrom(0, 1), activeRowId: 1, onRowOpen });
    fireEvent.keyDown(screen.getByLabelText('Seleccionar fila'), { key: ' ' });
    expect(onRowOpen).not.toHaveBeenCalled();
  });
});
