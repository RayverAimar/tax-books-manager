import { useState } from 'react';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import {
  exportSalesCSV,
  exportPurchasesCSV,
  exportSalesTXT,
  exportPurchasesTXT,
  exportSalesXLSX,
  exportPurchasesXLSX
} from '@/shared/lib/export/generic-export';
import {
  buildSireBaseName,
  buildSireFileName,
  buildSireZipFileName,
  type SireOpportunity
} from '@/shared/lib/export/sire-filename';
import { packSireZip } from '@/shared/lib/export/sire-package';
import { prepareForSireReplacement } from '@/shared/lib/export/sire-replacement';
import { validateForPvsire, type PvsireBatchResult } from '@/shared/lib/export/pvsire-row-validator';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType, ExportFormat } from '@/shared/types/invoice.types';
import { fileNameOf } from '@/shared/lib/utils/file-name';

export class SireValidationError extends Error {
  constructor(public readonly validation: PvsireBatchResult) {
    const rowsWithErrors = validation.rowResults.filter((r) => !r.result.ok).length;
    super(`Validación PVSIRE falló: ${validation.totalErrors} errores en ${rowsWithErrors} filas`);
    this.name = 'SireValidationError';
  }
}

export function useExport(type: InvoiceType, period?: string) {
  const { company } = useCompany();
  const { selectedPeriod } = usePeriod();
  const [isExporting, setIsExporting] = useState(false);

  // SIRE options (zip/txt only). opportunity: '01' accepts propuesta, '02' replaces it (default),
  // '03'/'04'/'05' are later/earlier adjustments and require a correlative.
  const handleExport = async (
    invoices: SalesInvoice[] | PurchaseInvoice[],
    format: ExportFormat,
    sireOptions?: { opportunity?: SireOpportunity; correlative?: string }
  ): Promise<string | null> => {
    try {
      setIsExporting(true);

      const periodToUse = period ?? selectedPeriod ?? '';
      const isSire = format === 'zip' || format === 'txt';

      const rows = isSire ? prepareForSireReplacement(invoices, type, company?.businessName) : invoices;
      if (isSire) {
        const validation = validateForPvsire(rows, type, periodToUse);
        if (!validation.ok) {
          setIsExporting(false);
          throw new SireValidationError(validation);
        }
        if (!company?.ruc || !/^\d{6}$/.test(periodToUse)) {
          throw new Error('Selecciona una empresa con RUC y un período para generar el archivo de SIRE');
        }
      }

      const sireNameOptions = {
        ruc: company?.ruc ?? '',
        period: periodToUse,
        type,
        opportunity: sireOptions?.opportunity ?? '02',
        correlative: sireOptions?.correlative
      };
      const bookType = type === 'sales' ? 'ventas' : 'compras';
      const plainName = `libro_${bookType}${periodToUse ? `_${periodToUse}` : ''}.${format}`;
      const { defaultFileName, filterName } = {
        zip: { defaultFileName: buildSireZipFileName(sireNameOptions), filterName: 'ZIP para SIRE' },
        txt: { defaultFileName: buildSireFileName(sireNameOptions), filterName: 'TXT de SIRE' },
        csv: { defaultFileName: plainName, filterName: 'CSV' },
        xlsx: { defaultFileName: plainName, filterName: 'Excel' }
      }[format];

      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: filterName, extensions: [format] }]
      });

      if (!filePath) {
        setIsExporting(false);
        return null;
      }

      const sales = rows as SalesInvoice[];
      const purchases = rows as PurchaseInvoice[];
      const txt = () => (type === 'sales' ? exportSalesTXT(sales) : exportPurchasesTXT(purchases));
      const encode = (text: string) => new TextEncoder().encode(text);

      let bytes: Uint8Array;
      switch (format) {
        case 'zip':
          bytes = await packSireZip(txt(), buildSireBaseName(sireNameOptions));
          break;
        case 'txt':
          bytes = encode(txt());
          break;
        case 'csv':
          bytes = encode(type === 'sales' ? exportSalesCSV(sales) : exportPurchasesCSV(purchases));
          break;
        case 'xlsx':
          bytes = await (type === 'sales' ? exportSalesXLSX(sales) : exportPurchasesXLSX(purchases));
          break;
      }

      await writeFile(filePath, bytes);

      // Audit: SHA-256 hash + export_history insert. A failed insert must not fail the export; the file is already
      // written.
      try {
        if (company?.id && periodToUse) {
          const hashBuf = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
          const fileHash = Array.from(new Uint8Array(hashBuf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          const fileName = fileNameOf(filePath);
          await RepositoryFactory.getExportHistoryRepository().create({
            companyId: company.id,
            type,
            period: periodToUse,
            format,
            opportunity: sireOptions?.opportunity ?? null,
            correlative: sireOptions?.correlative ?? null,
            recordCount: invoices.length,
            fileName,
            filePath,
            fileHash
          });
        }
      } catch (auditErr) {
        console.warn('[useExport] No se pudo registrar export_history:', auditErr);
      }

      setIsExporting(false);
      return filePath;
    } catch (error) {
      setIsExporting(false);
      throw error;
    }
  };

  return {
    handleExport,
    isExporting
  };
}
