import type { Column } from '@tanstack/react-table';
import { cn } from '@/shared/lib/utils';
import type { InvoiceColumnMeta } from './invoice-columns';

export interface PinnedOffset {
  left: number;
  last: boolean;
}

export function pinnedOffsets<TData>(columns: Column<TData, unknown>[]): Map<string, PinnedOffset> {
  const offsets = new Map<string, PinnedOffset>();
  let left = 0;
  let lastId: string | null = null;
  for (const column of columns) {
    const pinned = column.id === 'select' || (column.columnDef.meta as Partial<InvoiceColumnMeta> | undefined)?.pinned;
    if (!pinned) break;
    offsets.set(column.id, { left, last: false });
    left += column.getSize();
    lastId = column.id;
  }
  if (lastId) offsets.set(lastId, { left: offsets.get(lastId)!.left, last: true });
  return offsets;
}

export const pinnedClass = (pin: PinnedOffset | undefined) =>
  pin ? cn('sticky', pin.last && 'shadow-[1px_0_0_hsl(var(--border))]') : undefined;
