import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import { buildInvoiceColumns } from '@/shared/components/common/data-table/invoice-columns';
import type { InvoiceField } from '@/shared/components/common/data-table/invoice-fields';
import { fitColumnWidth, widestContentOf } from '@/shared/components/common/data-table/column-width';

const WIDEST_CONTENT: Record<string, string> = {
  voucherType: '00',
  supplierDocType: '0',
  customsYear: '0000',
  currency: 'USD',
  voucherStatus: '0',
  modifiedVoucherType: '00',
  noteType: '00',
  voucherSeries: 'B001',
  modifiedVoucherSeries: 'B001',
  voucherNumberStart: '00000000',
  voucherNumberEnd: '00000000',
  modifiedVoucherNumber: '00000000',
  ruc: '00000000000',
  supplierDocNumber: '00000000000',
  period: '000000',
  sunatCorrelative: '00000000000000000000000000000',
  supplierName: 'PROVEEDOR CORPORATIVO 00000 S.A.C.',
  businessName: 'COMERCIAL ANDINA DEMO S.A.C.',
  exchangeRate: '0.000',
  vatPercentage: '00.00'
};

const widthOf = (field: InvoiceField) => fitColumnWidth(field, widestContentOf(field, WIDEST_CONTENT));

/** Columns for the Registro de Compras, built once. */
export function usePurchasesColumns() {
  return useMemo<ColumnDef<PurchaseInvoice>[]>(() => buildInvoiceColumns<PurchaseInvoice>('purchases', widthOf), []);
}
