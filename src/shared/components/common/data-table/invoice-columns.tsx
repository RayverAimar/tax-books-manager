import type { Column, ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { keyColumnTone, type KeyColumnTone } from '@/shared/lib/utils/column-highlighting';
import { cn } from '@/shared/lib/utils';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { INVOICE_FIELDS, PINNED_FIELDS, formatFieldValue, type InvoiceField } from './invoice-fields';

export interface InvoiceColumnMeta {
  dataType: InvoiceField['dataType'];
  decimals: number;
  label: string;
  numeric: boolean;
  keyColumn: KeyColumnTone | null;
  pinned: boolean;
}

const VAT_AMOUNT_FIELD: Record<InvoiceType, string> = { sales: 'vatAmount', purchases: 'vatAmountTaxed' };

function orderedFields(type: InvoiceType): InvoiceField[] {
  const pinned = PINNED_FIELDS[type];
  const fields = INVOICE_FIELDS[type].filter((f) => !pinned.includes(f.field));
  const vatPercentage = fields.findIndex((f) => f.field === 'vatPercentage');
  if (vatPercentage !== -1) {
    const [moved] = fields.splice(vatPercentage, 1);
    const vatAmount = fields.findIndex((f) => f.field === VAT_AMOUNT_FIELD[type]);
    fields.splice(vatAmount === -1 ? fields.length : vatAmount, 0, moved);
  }
  const head = pinned.map((name) => INVOICE_FIELDS[type].find((f) => f.field === name)!);
  return [...head, ...fields];
}

function SortHeader<T>({ column, label, numeric }: { column: Column<T, unknown>; label: string; numeric: boolean }) {
  const sorted = column.getIsSorted();
  const cycle = () => {
    if (!sorted) column.toggleSorting(false);
    else if (sorted === 'asc') column.toggleSorting(true);
    else column.clearSorting();
  };
  const Arrow = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;
  return (
    <button
      type="button"
      onClick={cycle}
      className={cn(
        'group/sort flex h-full w-full cursor-pointer items-center gap-1 px-2 text-left',
        'transition-colors duration-100 hover:bg-foreground/[0.04] hover:text-foreground',
        numeric && 'flex-row-reverse text-right',
        sorted && 'bg-primary/[0.07] font-semibold text-foreground hover:bg-primary/10'
      )}
    >
      <span className="line-clamp-2 min-w-0">{label}</span>
      <Arrow
        aria-hidden="true"
        className={cn(
          'h-3.5 w-3.5 shrink-0',
          sorted
            ? 'text-primary'
            : 'h-3 w-3 text-faint opacity-0 transition-opacity duration-100 group-hover/sort:opacity-100'
        )}
        strokeWidth={sorted ? 2.25 : 2}
      />
    </button>
  );
}

export function buildInvoiceColumns<T>(type: InvoiceType, widthOf: (field: InvoiceField) => number): ColumnDef<T>[] {
  return orderedFields(type).map((field) => {
    const numeric = field.dataType === 'float' || field.dataType === 'integer';
    const meta: InvoiceColumnMeta = {
      dataType: field.dataType,
      decimals: field.decimals,
      label: field.label,
      numeric,
      keyColumn: keyColumnTone(type, field.field),
      pinned: PINNED_FIELDS[type].includes(field.field)
    };
    const size = widthOf(field);
    return {
      id: field.field,
      accessorKey: field.field,
      size,
      minSize: size,
      maxSize: size,
      meta,
      header: ({ column }) => <SortHeader column={column} label={field.label} numeric={numeric} />,
      cell: ({ getValue }) => {
        const value = getValue();
        const text = formatFieldValue(field, value);
        if (numeric && Number(value) === 0 && text !== '') return <span className="text-faint">{text}</span>;
        return text;
      }
    } as ColumnDef<T>;
  });
}
