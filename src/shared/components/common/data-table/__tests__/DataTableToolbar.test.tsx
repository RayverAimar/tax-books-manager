import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { DataTableToolbar } from '../DataTableToolbar';

function renderToolbar(props: Partial<ComponentProps<typeof DataTableToolbar>> = {}) {
  const handlers = { onColumnsModeChange: vi.fn(), onClearFilter: vi.fn(), onDiscardSelected: vi.fn() };
  render(
    <DataTableToolbar
      columnsMode="essential"
      allColumnsCount={51}
      resultCount={0}
      isFiltered={false}
      selectedRows={0}
      {...handlers}
      {...props}
    />
  );
  return handlers;
}

describe('DataTableToolbar', () => {
  it('cambia entre columnas esenciales y todas', () => {
    const { onColumnsModeChange } = renderToolbar();
    fireEvent.mouseDown(screen.getByText('Todas (51)'));
    expect(onColumnsModeChange).toHaveBeenCalledWith('all');
  });

  it('lleva a las columnas del contador', () => {
    const onShowKeyColumns = vi.fn();
    renderToolbar({ onShowKeyColumns });
    fireEvent.click(screen.getByRole('button', { name: /Columnas del contador/ }));
    expect(onShowKeyColumns).toHaveBeenCalled();
  });

  it('con búsqueda muestra los resultados y limpia el filtro', () => {
    const { onClearFilter } = renderToolbar({ isFiltered: true, resultCount: 2757 });
    expect(screen.getByText('2,757 resultados')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Limpiar filtro'));
    expect(onClearFilter).toHaveBeenCalled();
  });

  it('con selección muestra el conteo y descarta', () => {
    const { onDiscardSelected } = renderToolbar({ selectedRows: 3 });
    expect(screen.getByText('seleccionados')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Descartar 3 registros/));
    expect(onDiscardSelected).toHaveBeenCalled();
  });
});
