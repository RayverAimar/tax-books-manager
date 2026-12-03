import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const repo = {
  findPage: vi.fn(),
  summarize: vi.fn(),
  findIds: vi.fn(),
  getAll: vi.fn()
};

vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getSalesRepository: () => repo, getPurchasesRepository: () => repo }
}));

import { usePagedInvoices } from '../usePagedInvoices';

function page(offset: number, limit = 200) {
  return Array.from({ length: limit }, (_, i) => ({ id: offset + i + 1 }));
}

describe('usePagedInvoices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.findPage.mockImplementation(async (_c: number, _p: string, q: { offset: number }) => page(q.offset));
    repo.summarize.mockImplementation(async (_c: number, _p: string, search: string) =>
      search ? { count: 7, totals: { totalAmount: 70 } } : { count: 50000, totals: { totalAmount: 1e6 } }
    );
  });

  it('carga el conteo, los totales y la primera ventana del período', async () => {
    const { result } = renderHook(() => usePagedInvoices('sales', 1, '202510'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.rowCount).toBe(50000);
    expect(result.current.periodCount).toBe(50000);
    expect(result.current.totals).toEqual({ totalAmount: 1e6 });
    expect(result.current.rows).toHaveLength(200);
    expect(repo.findPage).toHaveBeenCalledWith(1, '202510', { offset: 0, limit: 200, search: '', sort: null });
  });

  it('solo pide filas cuando lo visible sale de la ventana cargada', async () => {
    const { result } = renderHook(() => usePagedInvoices('sales', 1, '202510'));
    await waitFor(() => expect(result.current.rows).toHaveLength(200));
    repo.findPage.mockClear();

    act(() => result.current.requestRange(100, 140));
    expect(repo.findPage).not.toHaveBeenCalled();

    act(() => result.current.requestRange(30000, 30040));
    await waitFor(() => expect(result.current.rowsStart).toBe(29940));
    expect(result.current.rows[0]).toEqual({ id: 29941 });
  });

  it('al buscar, el conteo y los totales son del resultado pero el período sigue completo', async () => {
    const { result } = renderHook(() => usePagedInvoices('sales', 1, '202510'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setSearch('proveedor 12'));
    await waitFor(() => expect(result.current.rowCount).toBe(7));
    expect(result.current.totals).toEqual({ totalAmount: 70 });
    expect(result.current.periodCount).toBe(50000);
  });

  it('descarta una ventana que llega después de otra más reciente', async () => {
    const { result } = renderHook(() => usePagedInvoices('sales', 1, '202510'));
    await waitFor(() => expect(result.current.rows).toHaveLength(200));

    let releaseSlow: () => void = () => {};
    repo.findPage.mockImplementationOnce(
      (_c: number, _p: string, q: { offset: number }) =>
        new Promise((resolve) => {
          releaseSlow = () => resolve(page(q.offset));
        })
    );
    act(() => result.current.requestRange(10000, 10040));
    act(() => result.current.requestRange(40000, 40040));
    await waitFor(() => expect(result.current.rowsStart).toBe(39940));

    await act(async () => releaseSlow());
    expect(result.current.rowsStart).toBe(39940);
  });

  it('seleccionar todo pide los ids de la búsqueda actual', async () => {
    repo.findIds.mockResolvedValue([1, 2]);
    const { result } = renderHook(() => usePagedInvoices('purchases', 1, '202510'));
    act(() => result.current.setSearch('x'));
    await expect(result.current.findAllIds()).resolves.toEqual([1, 2]);
    expect(repo.findIds).toHaveBeenCalledWith(1, '202510', 'x');
  });
});
