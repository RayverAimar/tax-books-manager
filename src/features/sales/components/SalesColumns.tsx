import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import { buildInvoiceColumns } from '@/shared/components/common/data-table/invoice-columns';
import type { InvoiceField } from '@/shared/components/common/data-table/invoice-fields';
import { fitColumnWidth, widestContentOf } from '@/shared/components/common/data-table/column-width';

const WIDEST_CONTENT: Record<string, string> = {
  voucherType: '00',
  customerDocType: '0',
  currency: 'USD',
  voucherStatus: '0',
  modifiedVoucherType: '00',
  noteType: '00',
  voucherSeries: 'B001',
  modifiedVoucherSeries: 'B001',
  voucherNumber: '00000000',
  voucherEndNumber: '00000000',
  modifiedVoucherNumber: '00000000',
  ruc: '00000000000',
  customerDocNumber: '00000000000',
  period: '000000',
  sunatCorrelative: '00000000000000000000000000000',
  customerName: 'CLIENTE CORPORATIVO 00000 S.A.C.',
  businessName: 'COMERCIAL ANDINA DEMO S.A.C.',
  exchangeRate: '0.000',
  vatPercentage: '00.00'
};

const widthOf = (field: InvoiceField) => fitColumnWidth(field, widestContentOf(field, WIDEST_CONTENT));

/** Columns for the Registro de Ventas, built once. */
export function useSalesColumns() {
  return useMemo<ColumnDef<SalesInvoice>[]>(() => buildInvoiceColumns<SalesInvoice>('sales', widthOf), []);
}
