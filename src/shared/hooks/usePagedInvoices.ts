import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SortingState } from '@tanstack/react-table';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import type { InvoiceRepository, InvoiceSummary } from '@/core/domain/repositories/invoice.repository';
import type { InvoiceType, InvoiceMap } from '@/shared/types/invoice.types';
import { showError } from '@/shared/lib/utils/toast';

const WINDOW_SIZE = 200;
const PREFETCH_ROWS = 60;
const EMPTY_SUMMARY: InvoiceSummary = { count: 0, totals: {} };

interface RowWindow<T extends InvoiceType> {
  start: number;
  rows: InvoiceMap<T>[];
}

// Period rows read in windows: SQLite pages, sorts, searches and totals; only the visible window lives in memory.
export function usePagedInvoices<T extends InvoiceType>(type: T, companyId: number | null, periodCode: string | null) {
  const repo = useMemo(
    () =>
      (type === 'sales'
        ? RepositoryFactory.getSalesRepository()
        : RepositoryFactory.getPurchasesRepository()) as unknown as InvoiceRepository<T>,
    [type]
  );

  const [search, setSearch] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [summary, setSummary] = useState<InvoiceSummary>(EMPTY_SUMMARY);
  const [periodCount, setPeriodCount] = useState(0);
  const [rowWindow, setRowWindow] = useState<RowWindow<T>>({ start: 0, rows: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const summaryRequest = useRef(0);
  const windowRequest = useRef(0);
  const visibleStart = useRef(0);
  const windowRef = useRef(rowWindow);

  useEffect(() => {
    windowRef.current = rowWindow;
  }, [rowWindow]);

  const sort = useMemo(() => (sorting[0] ? { field: sorting[0].id, desc: sorting[0].desc } : null), [sorting]);
  const queryKey = `${companyId}|${periodCode}|${search}|${sort?.field ?? ''}|${sort?.desc ?? ''}`;

  const fetchWindow = useCallback(
    (start: number) => {
      if (!companyId || !periodCode) return Promise.resolve<InvoiceMap<T>[]>([]);
      return repo.findPage(companyId, periodCode, { offset: start, limit: WINDOW_SIZE, search, sort });
    },
    [repo, companyId, periodCode, search, sort]
  );

  useEffect(() => {
    visibleStart.current = 0;
  }, [queryKey]);

  useEffect(() => {
    setIsLoading(true);
    setSummary(EMPTY_SUMMARY);
    setPeriodCount(0);
    setRowWindow({ start: 0, rows: [] });
  }, [companyId, periodCode]);

  useEffect(() => {
    if (!companyId || !periodCode) {
      setIsLoading(false);
      return;
    }
    const summaryId = ++summaryRequest.current;
    const windowId = ++windowRequest.current;
    const start = Math.max(0, visibleStart.current - PREFETCH_ROWS);

    Promise.all([
      repo.summarize(companyId, periodCode, search),
      search ? repo.summarize(companyId, periodCode, '').then((s) => s.count) : null,
      fetchWindow(start)
    ])
      .then(([filtered, unfilteredCount, rows]) => {
        if (summaryId !== summaryRequest.current) return;
        setSummary(filtered);
        setPeriodCount(unfilteredCount ?? filtered.count);
        if (windowId === windowRequest.current) setRowWindow({ start, rows });
      })
      .catch((error: unknown) => {
        if (summaryId !== summaryRequest.current) return;
        showError('No se pudieron cargar los registros', {
          description: error instanceof Error ? error.message : String(error)
        });
      })
      .finally(() => {
        if (summaryId === summaryRequest.current) setIsLoading(false);
      });
  }, [repo, companyId, periodCode, search, fetchWindow, version]);

  const requestRange = useCallback(
    (first: number, last: number) => {
      visibleStart.current = first;
      const { start, rows } = windowRef.current;
      if (first >= start && last < start + rows.length) return;

      const windowId = ++windowRequest.current;
      const from = Math.max(0, first - PREFETCH_ROWS);
      // A failed page keeps the rows on screen; the next scroll asks again.
      fetchWindow(from)
        .then((fetched) => {
          if (windowId === windowRequest.current) setRowWindow({ start: from, rows: fetched });
        })
        .catch(() => undefined);
    },
    [fetchWindow]
  );

  const patchRow = useCallback((id: number, fields: Partial<InvoiceMap<T>>) => {
    setRowWindow((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, ...fields } : row))
    }));
  }, []);

  const findLoaded = useCallback((id: number) => windowRef.current.rows.find((row) => row.id === id), []);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const loadAll = useCallback(
    () => (companyId && periodCode ? repo.getAll(companyId, periodCode) : Promise.resolve([])),
    [repo, companyId, periodCode]
  );

  const findAllIds = useCallback(
    () => (companyId && periodCode ? repo.findIds(companyId, periodCode, search) : Promise.resolve([])),
    [repo, companyId, periodCode, search]
  );

  return {
    rows: rowWindow.rows,
    rowsStart: rowWindow.start,
    rowCount: summary.count,
    totals: summary.totals,
    periodCount,
    isLoading,
    search,
    setSearch,
    sorting,
    setSorting,
    queryKey,
    requestRange,
    patchRow,
    findLoaded,
    reload,
    loadAll,
    findAllIds
  };
}
