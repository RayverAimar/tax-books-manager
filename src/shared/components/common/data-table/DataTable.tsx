import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type SortingState,
  type RowSelectionState,
  type VisibilityState
} from '@tanstack/react-table';
import { useState, useCallback, useMemo, useEffect, useRef, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { DevProfiler } from '@/shared/lib/utils/perf-debug';
import { DataTableFooter } from './DataTableFooter';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';
import { cn } from '@/shared/lib/utils';
import { formatDate } from '@/shared/lib/formatters/date';
import { showError } from '@/shared/lib/utils/toast';
import { parseCellInput } from './cell-input';
import type { InvoiceColumnMeta } from './invoice-columns';
import type { ViewportStore } from './viewport-store';
import { pinnedClass, pinnedOffsets } from './pinning';

const UNMEASURED_ROW_WINDOW = 60;
const ROW_HEIGHT = 24;
const HEADER_HEIGHT = 38;
const FOOTER_HEIGHT = 28;
const SELECT_WIDTH = 32;

const INVALID_CELL_STYLE: React.CSSProperties = {
  boxShadow: 'inset 0 0 0 1.5px hsl(var(--destructive))',
  color: 'hsl(var(--destructive))'
};

const FLASH_FRAMES: Keyframe[] = [
  { boxShadow: 'inset 0 0 0 999px hsl(var(--primary) / 0.3)' },
  { boxShadow: 'inset 0 0 0 999px hsl(var(--primary) / 0)' }
];

const KEY_CELL = { key: 'bg-key-cell', strong: 'bg-key-strong' } as const;

type DataType = 'string' | 'integer' | 'float' | 'date';
type ColumnMeta = Partial<InvoiceColumnMeta>;

export interface RowMenuContext<TData> {
  row: TData;
  index: number;
  columnId: string | null;
  editCell: (() => void) | null;
}

interface MenuState<TData> extends RowMenuContext<TData> {
  x: number;
  y: number;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  /** A window of the result starting at `rowsStart`. */
  rows: TData[];
  rowsStart: number;
  rowCount: number;
  onVisibleRangeChange: (first: number, last: number) => void;
  /** Changes with the query; scrolls back to the top. */
  queryKey: string;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  rowSelection: RowSelectionState;
  onRowSelectionChange: OnChangeFn<RowSelectionState>;
  onSelectAll: () => void;
  onCellEdit?: (rowId: number, columnId: string, newValue: unknown) => Promise<void>;
  editableColumns?: string[];
  columnVisibility?: VisibilityState;
  totals?: Record<string, number>;
  cellIssues?: ReadonlyMap<number, ReadonlyMap<string, string>>;
  activeRowId?: number | null;
  onRowActivate?: (row: TData, index: number) => void;
  onRowOpen?: (row: TData, index: number) => void;
  rowMenu?: (context: RowMenuContext<TData>) => ReactNode;
  /** Scrolls to the row and flashes it; a new object repeats the effect. */
  revealRow?: { id: number; index: number } | null;
  /** Each new value scrolls to the accountant's key columns. */
  revealKeyColumns?: number;
  viewport?: ViewportStore;
  /** Dev only (perf harness). */
  overscanOverride?: number;
}

export function DataTable<TData, TValue>({
  columns,
  rows: loadedRows,
  rowsStart,
  rowCount,
  onVisibleRangeChange,
  queryKey,
  sorting,
  onSortingChange,
  rowSelection,
  onRowSelectionChange,
  onSelectAll,
  onCellEdit,
  editableColumns,
  columnVisibility,
  totals,
  cellIssues,
  activeRowId,
  onRowActivate,
  onRowOpen,
  rowMenu,
  revealRow,
  revealKeyColumns,
  viewport,
  overscanOverride
}: DataTableProps<TData, TValue>) {
  const [editingCell, setEditingCell] = useState<{ rowId: number; columnId: string } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [originalEditValue, setOriginalEditValue] = useState<string>('');
  const [editingDataType, setEditingDataType] = useState<DataType>('string');
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const [menu, setMenu] = useState<MenuState<TData> | null>(null);
  const flashIdRef = useRef<number | null>(null);

  const selectedCount = Object.keys(rowSelection).length;
  const allSelected = rowCount > 0 && selectedCount >= rowCount;

  const selectionColumn: ColumnDef<TData, unknown> = useMemo(
    () => ({
      id: 'select',
      header: () => (
        <div className="flex h-full items-center justify-center">
          <Checkbox
            checked={allSelected || (selectedCount > 0 && 'indeterminate')}
            onCheckedChange={() => (allSelected ? onRowSelectionChange({}) : onSelectAll())}
            aria-label="Seleccionar todo"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Seleccionar fila"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ),
      size: SELECT_WIDTH,
      minSize: SELECT_WIDTH,
      enableSorting: false,
      enableHiding: false
    }),
    [allSelected, selectedCount, onRowSelectionChange, onSelectAll]
  );

  const tableColumns = useMemo(() => [selectionColumn, ...columns], [columns, selectionColumn]);

  const table = useReactTable({
    data: loadedRows,
    columns: tableColumns,
    state: {
      sorting,
      rowSelection,
      columnVisibility: columnVisibility ?? {}
    },
    enableRowSelection: true,
    manualSorting: true,
    manualFiltering: true,
    getRowId: (row) => String((row as { id?: number | string }).id ?? ''),
    onSortingChange,
    onRowSelectionChange,
    getCoreRowModel: getCoreRowModel(),
    defaultColumn: {
      minSize: 40,
      maxSize: 800
    }
  });

  const visibleColumns = table.getVisibleLeafColumns();
  const pins = useMemo(() => pinnedOffsets(visibleColumns), [visibleColumns]);
  const tableWidth = visibleColumns.reduce((sum, column) => sum + column.getSize(), 0);

  const canEdit = useCallback(
    (columnId: string) =>
      Boolean(onCellEdit) && columnId !== 'select' && (!editableColumns || editableColumns.includes(columnId)),
    [onCellEdit, editableColumns]
  );

  const handleCellDoubleClick = useCallback(
    (rowId: number, columnId: string, currentValue: unknown, dataType: DataType) => {
      if (!canEdit(columnId)) return;

      setEditingCell({ rowId, columnId });
      setEditingDataType(dataType);

      const text =
        currentValue === null || currentValue === undefined
          ? ''
          : dataType === 'date'
            ? formatDate(currentValue as Date | string)
            : String(currentValue);
      setEditValue(text);
      setOriginalEditValue(text);
    },
    [canEdit]
  );

  const handleCellEditCancel = useCallback(() => {
    setEditingCell(null);
    setEditValue('');
    setOriginalEditValue('');
    setEditingDataType('string');
  }, []);

  // Leaving the cell saves it, like Excel; a SUNAT rejection restores the old value.
  // With Enter, a rejection keeps the cell open for correction.
  const handleCellEditSave = useCallback(
    async (closeOnReject: boolean) => {
      if (!editingCell || !onCellEdit || savingRef.current) return;
      if (editValue === originalEditValue) {
        handleCellEditCancel();
        return;
      }

      const decimals = (table.getColumn(editingCell.columnId)?.columnDef.meta as ColumnMeta | undefined)?.decimals;
      const parsed = parseCellInput(editValue, editingDataType, decimals);
      if (!parsed.ok) {
        showError(parsed.title, { description: parsed.description });
        if (closeOnReject) handleCellEditCancel();
        else setEditValue(originalEditValue);
        return;
      }

      savingRef.current = true;
      setIsSaving(true);
      try {
        await onCellEdit(editingCell.rowId, editingCell.columnId, parsed.value);
        handleCellEditCancel();
      } catch {
        if (closeOnReject) handleCellEditCancel();
      } finally {
        savingRef.current = false;
        setIsSaving(false);
      }
    },
    [editingCell, editValue, originalEditValue, editingDataType, onCellEdit, handleCellEditCancel, table]
  );

  const handleCellEditKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleCellEditSave(false);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCellEditCancel();
      } else if (e.key === 'Home' || e.key === 'End') {
        // On macOS Home/End scroll the table, which would move the edited row out of view and close it.
        e.preventDefault();
        const input = e.currentTarget;
        const at = e.key === 'Home' ? 0 : input.value.length;
        input.setSelectionRange(
          e.shiftKey ? Math.min(at, input.selectionStart ?? at) : at,
          e.shiftKey ? Math.max(at, input.selectionEnd ?? at) : at
        );
      }
    },
    [handleCellEditSave, handleCellEditCancel]
  );

  const rows = table.getRowModel().rows;

  // Rows not yet loaded from SQLite render as reserved space.
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Overscan 10: more DOM slows sort/selection/scroll linearly (measured in Chromium and WKWebView).
  const OVERSCAN = overscanOverride ?? 10;
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN
  });
  const measuredVirtualRows = virtualizer.getVirtualItems();
  // Before the container is measured, paint only a first window: all rows would freeze the UI.
  const virtualRows =
    measuredVirtualRows.length > 0 || rowCount === 0
      ? measuredVirtualRows
      : Array.from({ length: Math.min(rowCount, UNMEASURED_ROW_WINDOW) }, (_, index) => ({
          index,
          start: index * ROW_HEIGHT,
          end: (index + 1) * ROW_HEIGHT,
          key: index,
          size: ROW_HEIGHT,
          lane: 0
        }));
  const totalHeight = virtualizer.getTotalSize();
  const useVirtualOffsets = measuredVirtualRows.length > 0;
  const paddingTop = useVirtualOffsets ? virtualRows[0].start : 0;
  const paddingBottom = useVirtualOffsets ? totalHeight - virtualRows[virtualRows.length - 1].end : 0;

  const firstRendered = virtualRows[0]?.index ?? 0;
  const lastRendered = virtualRows[virtualRows.length - 1]?.index ?? 0;
  useEffect(() => {
    if (rowCount > 0) onVisibleRangeChange(firstRendered, lastRendered);
  }, [firstRendered, lastRendered, rowCount, onVisibleRangeChange]);

  const scrollOffset = virtualizer.scrollOffset ?? 0;
  const viewportHeight = virtualizer.scrollRect?.height ?? 0;
  useEffect(() => {
    if (!viewport) return;
    if (rowCount === 0) return viewport.set(0, -1);
    if (viewportHeight === 0) return viewport.set(firstRendered, lastRendered);
    const first = Math.min(rowCount - 1, Math.floor(scrollOffset / ROW_HEIGHT));
    const bodyHeight = viewportHeight - HEADER_HEIGHT - FOOTER_HEIGHT;
    const last = Math.min(rowCount - 1, Math.floor((scrollOffset + bodyHeight) / ROW_HEIGHT) - 1);
    viewport.set(first, Math.max(first, last));
  }, [viewport, rowCount, scrollOffset, viewportHeight, firstRendered, lastRendered]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [queryKey]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!revealKeyColumns || !container) return;
    const keys = container.querySelectorAll<HTMLElement>('th[data-key-column]');
    if (keys.length === 0) return;
    // Land the first key column right after the pinned columns.
    let pinnedEnd = 0;
    for (const th of container.querySelectorAll<HTMLElement>('thead th')) {
      if (th.style.left) pinnedEnd = Math.max(pinnedEnd, parseFloat(th.style.left) + th.offsetWidth);
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({ left: keys[0].offsetLeft - pinnedEnd, behavior: reduce ? 'auto' : 'smooth' });
  }, [revealKeyColumns]);

  useEffect(() => {
    if (!revealRow) return;
    flashIdRef.current = revealRow.id;
    virtualizer.scrollToIndex(revealRow.index, { align: 'center' });
  }, [revealRow, virtualizer]);

  // The flashed row may arrive late from SQLite, so retry on every render until it is painted.
  useEffect(() => {
    const id = flashIdRef.current;
    if (id === null) return;
    const tr = scrollContainerRef.current?.querySelector(`tr[data-row-id="${id}"]`);
    if (!tr) return;
    flashIdRef.current = null;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const cell of tr.children) {
      cell.animate?.(FLASH_FRAMES, { duration: 1500, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' });
    }
  }, [revealRow, loadedRows, firstRendered, lastRendered]);

  const rowAt = useCallback(
    (index: number) => (index >= rowsStart ? rows[index - rowsStart]?.original : undefined),
    [rows, rowsStart]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onRowOpen || (e.key !== 'Enter' && e.key !== ' ')) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || (e.key === ' ' && target !== e.currentTarget)) return;
    const fromTarget = target.closest<HTMLElement>('tr[data-index]')?.dataset.index;
    let index = fromTarget === undefined ? -1 : Number(fromTarget);
    if (index === -1) {
      const selectedIds = Object.keys(rowSelection);
      const id = activeRowId ?? (selectedIds.length === 1 ? Number(selectedIds[0]) : null);
      const found = rows.findIndex((row) => Number((row.original as { id?: number }).id) === id);
      index = found === -1 ? -1 : found + rowsStart;
    }
    const row = index === -1 ? undefined : rowAt(index);
    if (!row) return;
    e.preventDefault();
    onRowOpen(row, index);
  };

  const columnCount = visibleColumns.length + 1;
  // With few rows the table fills the height so the footer stays at the bottom.
  const fillsViewport = viewportHeight > 0 && totalHeight + HEADER_HEIGHT + FOOTER_HEIGHT < viewportHeight;

  return (
    <div
      ref={scrollContainerRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className="relative h-full min-h-0 overflow-auto bg-background outline-none [overflow-anchor:none]"
      data-testid="data-table-scroll"
    >
      <DevProfiler id="DataTable">
        <table
          className="table-fixed border-separate border-spacing-0 text-sm"
          style={{ width: '100%', minWidth: tableWidth, height: fillsViewport ? '100%' : undefined }}
        >
          <colgroup>
            {visibleColumns.map((column) => (
              <col key={column.id} style={{ width: column.getSize() }} />
            ))}
            <col />
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const pin = pins.get(header.column.id);
                  const meta = header.column.columnDef.meta as ColumnMeta | undefined;
                  return (
                    <th
                      key={header.id}
                      aria-sort={
                        header.column.getIsSorted() === 'asc'
                          ? 'ascending'
                          : header.column.getIsSorted() === 'desc'
                            ? 'descending'
                            : undefined
                      }
                      data-key-column={meta?.keyColumn ? true : undefined}
                      style={{ left: pin?.left }}
                      className={cn(
                        'sticky top-0 z-[3] h-[38px] border-b border-r border-b-border border-r-rule bg-card p-0',
                        'text-left align-middle text-2xs font-medium leading-tight text-muted-foreground',
                        meta?.numeric && 'text-right',
                        meta?.keyColumn && 'bg-primary text-primary-foreground',
                        pin && 'z-[4]',
                        pinnedClass(pin)
                      )}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  );
                })}
                <th aria-hidden="true" className="sticky top-0 z-[3] border-b bg-card p-0" />
              </tr>
            ))}
          </thead>
          <tbody>
            {rowCount ? (
              <>
                {paddingTop > 0 && (
                  <tr aria-hidden="true">
                    <td colSpan={columnCount} style={{ height: paddingTop, padding: 0, border: 'none' }} />
                  </tr>
                )}
                {virtualRows.map((virtualRow) => {
                  const row = rows[virtualRow.index - rowsStart];
                  if (!row) {
                    return (
                      <tr key={`pending-${virtualRow.index}`} aria-busy="true" style={{ height: ROW_HEIGHT }}>
                        <td colSpan={columnCount} className="border-b border-rule" />
                      </tr>
                    );
                  }
                  const rowId = Number((row.original as { id?: number }).id ?? row.id);
                  const isSelected = row.getIsSelected();
                  const isActive = activeRowId === rowId;
                  const highlighted = isSelected || isActive;
                  return (
                    <tr
                      key={row.id}
                      data-row-id={rowId}
                      data-index={virtualRow.index}
                      data-state={isSelected ? 'selected' : undefined}
                      aria-current={isActive || undefined}
                      onClick={() => onRowActivate?.(row.original, virtualRow.index)}
                      onContextMenu={
                        rowMenu
                          ? (e) => {
                              e.preventDefault();
                              const columnId =
                                (e.target as HTMLElement).closest<HTMLElement>('td[data-column]')?.dataset.column ??
                                null;
                              const cell = row.getVisibleCells().find((c) => c.column.id === columnId);
                              const meta = cell?.column.columnDef.meta as ColumnMeta | undefined;
                              setMenu({
                                x: e.clientX,
                                y: e.clientY,
                                row: row.original,
                                index: virtualRow.index,
                                columnId,
                                editCell:
                                  cell && columnId && canEdit(columnId)
                                    ? () =>
                                        handleCellDoubleClick(
                                          rowId,
                                          columnId,
                                          cell.getValue(),
                                          meta?.dataType ?? 'string'
                                        )
                                    : null
                              });
                            }
                          : undefined
                      }
                      className={cn(
                        'group/row',
                        onRowActivate && 'cursor-pointer',
                        // content-visibility lets the browser skip layout and paint of off-screen rows.
                        '[content-visibility:auto] [contain-intrinsic-size:auto_24px]'
                      )}
                      style={{ height: ROW_HEIGHT }}
                    >
                      {row.getVisibleCells().map((cell, cellIndex) => {
                        const columnId = cell.column.id;
                        const meta = cell.column.columnDef.meta as ColumnMeta | undefined;
                        const pin = pins.get(columnId);
                        const isEditing = editingCell?.rowId === rowId && editingCell?.columnId === columnId;
                        const issue = cellIssues?.get(rowId)?.get(columnId);

                        return (
                          <td
                            key={cell.id}
                            data-column={columnId}
                            style={{ left: pin?.left, ...(issue && INVALID_CELL_STYLE) }}
                            title={issue}
                            aria-invalid={issue ? true : undefined}
                            className={cn(
                              'h-6 overflow-hidden text-ellipsis whitespace-nowrap border-b border-r border-rule px-2',
                              'group-hover/row:shadow-[inset_0_0_0_999px_hsl(var(--foreground)/0.035)]',
                              meta?.numeric && 'text-right tabular-nums',
                              columnId === 'select' && 'px-0',
                              highlighted
                                ? 'bg-sel-row'
                                : pin
                                  ? 'bg-background'
                                  : meta?.keyColumn && KEY_CELL[meta.keyColumn],
                              pin && 'z-[2]',
                              pinnedClass(pin),
                              isActive && cellIndex === 0 && 'shadow-[inset_2px_0_0_hsl(var(--primary))]',
                              isEditing && 'relative overflow-visible p-0'
                            )}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              if (columnId === 'select') {
                                onRowOpen?.(row.original, virtualRow.index);
                                return;
                              }
                              handleCellDoubleClick(rowId, columnId, cell.getValue(), meta?.dataType ?? 'string');
                            }}
                          >
                            {isEditing ? (
                              <input
                                type="text"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={handleCellEditKeyDown}
                                onBlur={() => void handleCellEditSave(true)}
                                onClick={(e) => e.stopPropagation()}
                                onFocus={(e) => e.currentTarget.select()}
                                autoFocus
                                disabled={isSaving}
                                className={cn(
                                  'absolute inset-0 z-[5] h-full w-full rounded-[2px] bg-control px-[7px] font-medium',
                                  'shadow-[0_0_0_2px_hsl(var(--primary)),0_4px_12px_rgba(0,0,0,0.12)] outline-none',
                                  meta?.numeric && 'text-right tabular-nums'
                                )}
                              />
                            ) : (
                              flexRender(cell.column.columnDef.cell, cell.getContext())
                            )}
                          </td>
                        );
                      })}
                      <td
                        className={cn(
                          'border-b border-rule',
                          'group-hover/row:shadow-[inset_0_0_0_999px_hsl(var(--foreground)/0.035)]',
                          highlighted && 'bg-sel-row'
                        )}
                      />
                    </tr>
                  );
                })}
                {paddingBottom > 0 && (
                  <tr aria-hidden="true">
                    <td colSpan={columnCount} style={{ height: paddingBottom, padding: 0, border: 'none' }} />
                  </tr>
                )}
              </>
            ) : (
              <tr>
                <td colSpan={columnCount} className="h-24 text-center text-muted-foreground">
                  No se encontraron resultados.
                </td>
              </tr>
            )}
            {fillsViewport && (
              <tr aria-hidden="true" style={{ height: '100%' }}>
                <td colSpan={columnCount} style={{ padding: 0, border: 'none' }} />
              </tr>
            )}
          </tbody>
          <DataTableFooter columns={visibleColumns} pins={pins} totals={totals} />
        </table>
      </DevProfiler>
      {rowMenu && (
        <DropdownMenu open={menu !== null} onOpenChange={(open) => !open && setMenu(null)} modal={false}>
          <DropdownMenuTrigger asChild>
            <span
              aria-hidden="true"
              tabIndex={-1}
              className="pointer-events-none fixed h-0 w-0"
              style={{ left: menu?.x ?? 0, top: menu?.y ?? 0 }}
            />
          </DropdownMenuTrigger>
          {menu && (
            <DropdownMenuContent
              align="start"
              side="bottom"
              sideOffset={2}
              className="min-w-[220px]"
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              {rowMenu(menu)}
            </DropdownMenuContent>
          )}
        </DropdownMenu>
      )}
    </div>
  );
}
