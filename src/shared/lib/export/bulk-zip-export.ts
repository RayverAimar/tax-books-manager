import JSZip from 'jszip';
import { exportSalesCSV, exportPurchasesCSV, exportSalesTXT, exportPurchasesTXT } from './generic-export';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

export type BulkExportFormat = 'csv' | 'txt';

export interface PeriodExportData {
  period: string;
  salesRecords: SalesInvoice[];
  purchaseRecords: PurchaseInvoice[];
}

export interface BulkExportResult {
  success: boolean;
  periodsExported: number;
  salesFilesCreated: number;
  purchasesFilesCreated: number;
  zipBlob?: Blob;
  errors: string[];
}

function getFileExtension(format: BulkExportFormat): string {
  switch (format) {
    case 'csv':
      return 'csv';
    case 'txt':
      return 'txt';
  }
}

function exportSalesData(records: SalesInvoice[], format: BulkExportFormat): string {
  switch (format) {
    case 'csv':
      return exportSalesCSV(records);
    case 'txt':
      return exportSalesTXT(records);
  }
}

function exportPurchasesData(records: PurchaseInvoice[], format: BulkExportFormat): string {
  switch (format) {
    case 'csv':
      return exportPurchasesCSV(records);
    case 'txt':
      return exportPurchasesTXT(records);
  }
}

export async function createBulkExportZip(
  periodsData: PeriodExportData[],
  format: BulkExportFormat
): Promise<BulkExportResult> {
  const result: BulkExportResult = {
    success: false,
    periodsExported: 0,
    salesFilesCreated: 0,
    purchasesFilesCreated: 0,
    errors: []
  };

  try {
    const zip = new JSZip();
    const extension = getFileExtension(format);

    const comprasFolder = zip.folder('compras');
    const ventasFolder = zip.folder('ventas');

    if (!comprasFolder || !ventasFolder) {
      throw new Error('Error al crear carpetas en el ZIP');
    }

    for (const periodData of periodsData) {
      try {
        if (periodData.salesRecords && periodData.salesRecords.length > 0) {
          const salesContent = exportSalesData(periodData.salesRecords, format);
          ventasFolder.file(`${periodData.period}.${extension}`, salesContent);
          result.salesFilesCreated++;
        }

        if (periodData.purchaseRecords && periodData.purchaseRecords.length > 0) {
          const purchasesContent = exportPurchasesData(periodData.purchaseRecords, format);
          comprasFolder.file(`${periodData.period}.${extension}`, purchasesContent);
          result.purchasesFilesCreated++;
        }

        result.periodsExported++;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
        result.errors.push(`Error al procesar período ${periodData.period}: ${errorMsg}`);
      }
    }

    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });

    result.zipBlob = zipBlob;
    result.success = result.errors.length === 0 && result.periodsExported > 0;

    return result;
  } catch (error) {
    result.errors.push(
      `Error al generar el archivo ZIP: ${error instanceof Error ? error.message : 'Error desconocido'}`
    );
    return result;
  }
}
