import JSZip from 'jszip';
import { importSalesCSV, importSalesTXT } from '@/features/sales/lib/sales-import';
import { importPurchasesCSV, importPurchasesTXT } from '@/features/purchases/lib/purchases-import';
import { decodeFileBytes } from '@/shared/lib/utils/encoding';
import type { InvoiceType } from '@/shared/types/invoice.types';
import type { ImportResult } from '@/shared/lib/import/import-types';
import type { LedgerInvoice } from './reconcile';

async function parseText(type: InvoiceType, name: string, text: string): Promise<ImportResult<LedgerInvoice>> {
  const txt = name.toLowerCase().endsWith('.txt');
  if (type === 'sales') return txt ? importSalesTXT(text) : importSalesCSV(text);
  return txt ? importPurchasesTXT(text) : importPurchasesCSV(text);
}

/** Reads what SIRE hands out: its ZIP, or the TXT/CSV inside it. */
export async function readSireFile(
  type: InvoiceType,
  name: string,
  bytes: Uint8Array
): Promise<ImportResult<LedgerInvoice>> {
  if (!name.toLowerCase().endsWith('.zip')) return parseText(type, name, decodeFileBytes(bytes).text);

  const zip = await JSZip.loadAsync(bytes);
  const entries = Object.values(zip.files).filter(
    (entry) => !entry.dir && !entry.name.includes('__MACOSX') && /\.(txt|csv)$/i.test(entry.name)
  );
  if (entries.length === 0) {
    return { success: false, data: [], errors: ['El ZIP no tiene ningún TXT o CSV de SIRE.'], warnings: [] };
  }

  const merged: ImportResult<LedgerInvoice> = { success: true, data: [], errors: [], warnings: [] };
  for (const entry of entries) {
    const result = await parseText(type, entry.name, decodeFileBytes(await entry.async('uint8array')).text);
    merged.success &&= result.success;
    merged.data.push(...result.data);
    merged.errors.push(...result.errors);
    merged.warnings.push(...result.warnings);
  }
  return merged;
}
