import type { Column } from '@tanstack/react-table';
import { DevProfiler } from '@/shared/lib/utils/perf-debug';
import { cn } from '@/shared/lib/utils';
import { formatAmount } from '@/shared/components/shell/format';
import type { InvoiceColumnMeta } from './invoice-columns';
import { pinnedClass, type PinnedOffset } from './pinning';

interface DataTableFooterProps<TData> {
  columns: Column<TData, unknown>[];
  pins: ReadonlyMap<string, PinnedOffset>;
  totals?: Record<string, number>;
}

const CELL = 'sticky bottom-0 z-[3] h-7 border-t border-r border-t-border border-r-rule bg-card px-2 font-semibold';

function DataTableFooterInner<TData>({ columns, pins, totals }: DataTableFooterProps<TData>) {
  // "Totales" spans the checkbox cell and the first pinned column.
  const [, , ...rest] = columns;
  const second = columns[1];
  return (
    <tfoot>
      <tr>
        <td
          colSpan={second ? 2 : 1}
          style={{ left: 0 }}
          className={cn(CELL, 'z-[4]', pinnedClass(pins.get(second?.id ?? '')))}
        >
          Totales
        </td>
        {rest.map((column) => {
          const meta = column.columnDef.meta as Partial<InvoiceColumnMeta> | undefined;
          const pin = pins.get(column.id);
          const total = meta?.numeric ? totals?.[column.id] : undefined;
          return (
            <td
              key={column.id}
              style={{ left: pin?.left }}
              className={cn(
                CELL,
                'overflow-hidden text-ellipsis whitespace-nowrap text-right tabular-nums',
                meta?.keyColumn && 'bg-primary text-primary-foreground',
                pin && 'z-[4]',
                pinnedClass(pin)
              )}
            >
              {total !== undefined && total !== 0 ? formatAmount(total) : null}
            </td>
          );
        })}
        <td className={cn(CELL, 'border-r-0')} />
      </tr>
    </tfoot>
  );
}

export function DataTableFooter<TData>(props: DataTableFooterProps<TData>) {
  return (
    <DevProfiler id="DataTableFooter">
      <DataTableFooterInner {...props} />
    </DevProfiler>
  );
}
