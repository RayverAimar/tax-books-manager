import JSZip from 'jszip';
import Papa from 'papaparse';
import { resolveColumns, SALES_HEADER_PROFILE, PURCHASE_HEADER_PROFILE } from './sunat-headers';
import { SALES_SUNAT_COLUMNS_MAPPING, PURCHASE_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { emitDataImported } from '@/shared/lib/events/data-events';
import { foreignRucs } from './foreign-ruc';
import { decodeFileBytes } from '@/shared/lib/utils/encoding';
import { splitByExisting } from '@/shared/lib/sire/reconcile';
import type { ImportResult } from './import-types';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

export interface ZipFileInfo {
  path: string;
  period: string;
  type: InvoiceType;
  content: string;
}

export interface FileValidationError {
  filePath: string;
  error: string;
}

export interface PeriodCollision {
  period: string;
  type: InvoiceType;
  existingRecordCount: number;
  declared: boolean;
}

export interface ZipValidationResult {
  success: boolean;
  filesProcessed: number;
  errors: FileValidationError[];
  validatedFiles?: ZipFileInfo[];
}

export interface BulkImportResult {
  success: boolean;
  filesProcessed: number;
  recordsImported: number;
  /** Vouchers left out when appending because the period already had them. */
  recordsSkipped: number;
  errors: FileValidationError[];
  periodCollisions: PeriodCollision[];
}

function getCurrentPeriod(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  return `${year}${month}`;
}

function validatePeriod(period: string): { valid: boolean; error?: string } {
  if (!/^\d{6}$/.test(period)) {
    return {
      valid: false,
      error: `Formato de período inválido: ${period}. Debe ser YYYYMM (ej: 202408)`
    };
  }

  const month = parseInt(period.substring(4, 6));

  if (month < 1 || month > 12) {
    return {
      valid: false,
      error: `Mes inválido en período ${period}: ${month}`
    };
  }

  if (period < '202408') {
    return {
      valid: false,
      error: `Período ${period} es anterior a Agosto 2024 (202408). Solo se aceptan períodos desde 202408 en adelante`
    };
  }

  const currentPeriod = getCurrentPeriod();
  if (period > currentPeriod) {
    return {
      valid: false,
      error: `Período ${period} es futuro. El período actual es ${currentPeriod}`
    };
  }

  return { valid: true };
}

/** Accepts the app's columns, the SIRE proposal's, or a headerless SIRE TXT by its width. */
function validateFileHeaders(
  content: string,
  type: 'sales' | 'purchases',
  filePath: string
): { valid: boolean; error?: string } {
  const firstLine =
    content
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/, 1)[0]
      ?.trim() ?? '';
  if (!firstLine) {
    return { valid: false, error: `Archivo ${filePath} está vacío` };
  }

  const delimiter = filePath.toLowerCase().endsWith('.txt') ? '|' : ',';
  const firstRow = Papa.parse<string[]>(firstLine, { delimiter, header: false }).data[0] ?? [];
  const { mappings, profile } =
    type === 'sales'
      ? { mappings: SALES_SUNAT_COLUMNS_MAPPING, profile: SALES_HEADER_PROFILE }
      : { mappings: PURCHASE_SUNAT_COLUMNS_MAPPING, profile: PURCHASE_HEADER_PROFILE };
  const resolution = resolveColumns(firstRow, mappings, profile);

  if (resolution.error) {
    return { valid: false, error: `Archivo ${filePath}: ${resolution.error}` };
  }
  const problems: string[] = [];
  if (resolution.missing.length > 0) {
    const suffix = resolution.missing.length > 5 ? '...' : '';
    problems.push(`  - Columnas faltantes: ${resolution.missing.slice(0, 5).join(', ')}${suffix}`);
  }
  if (resolution.unknown.length > 0) {
    const suffix = resolution.unknown.length > 5 ? '...' : '';
    problems.push(`  - Columnas no reconocidas: ${resolution.unknown.slice(0, 5).join(', ')}${suffix}`);
  }
  if (problems.length > 0) {
    return { valid: false, error: `Archivo ${filePath} no cumple con el formato SUNAT:\n${problems.join('\n')}` };
  }
  return { valid: true };
}

export async function processZipFile(file: File): Promise<ZipValidationResult> {
  const result: ZipValidationResult = {
    success: false,
    filesProcessed: 0,
    errors: []
  };

  try {
    const zip = await JSZip.loadAsync(file);
    const files: ZipFileInfo[] = [];

    for (const [path, zipEntry] of Object.entries(zip.files)) {
      if (zipEntry.dir) continue;

      if (path.includes('/.') || path.startsWith('.')) continue;

      // Accepts compras/YYYYMM.csv or parent-folder/compras/YYYYMM.csv
      const pathParts = path.split('/').filter((p) => p.length > 0);

      if (pathParts.length < 2) {
        result.errors.push({
          filePath: path,
          error: 'Estructura de carpetas incorrecta. Los archivos deben estar en carpetas compras/ o ventas/'
        });
        continue;
      }

      const fileName = pathParts[pathParts.length - 1];
      const folder = pathParts[pathParts.length - 2].toLowerCase();

      if (folder !== 'compras' && folder !== 'ventas') {
        result.errors.push({
          filePath: path,
          error: `Carpeta inválida: ${folder}. Solo se aceptan 'compras' o 'ventas'`
        });
        continue;
      }

      const type = folder === 'compras' ? 'purchases' : 'sales';

      if (!/\.(csv|txt)$/i.test(fileName)) {
        result.errors.push({
          filePath: path,
          error: `Formato de archivo no soportado: ${fileName}. Solo se aceptan .csv y .txt`
        });
        continue;
      }

      const periodMatch = fileName.match(/^(\d{6})\.(csv|txt)$/i);
      if (!periodMatch) {
        result.errors.push({
          filePath: path,
          error: `Nombre de archivo inválido: ${fileName}. Debe ser YYYYMM.csv o YYYYMM.txt`
        });
        continue;
      }

      const period = periodMatch[1];

      const periodValidation = validatePeriod(period);
      if (!periodValidation.valid) {
        result.errors.push({
          filePath: path,
          error: periodValidation.error!
        });
        continue;
      }

      const content = decodeFileBytes(await zipEntry.async('uint8array')).text;

      const headerValidation = validateFileHeaders(content, type, path);
      if (!headerValidation.valid) {
        result.errors.push({
          filePath: path,
          error: headerValidation.error!
        });
        continue;
      }

      files.push({
        path,
        period,
        type,
        content
      });
    }

    if (files.length === 0) {
      result.errors.push({
        filePath: '',
        error: 'No se encontraron archivos válidos en el ZIP'
      });
      return result;
    }

    result.filesProcessed = files.length;
    result.success = true;

    return {
      ...result,
      validatedFiles: files
    };
  } catch (error) {
    result.errors.push({
      filePath: '',
      error: `Error al procesar el archivo ZIP: ${error instanceof Error ? error.message : 'Error desconocido'}`
    });
    return result;
  }
}

export async function checkPeriodCollisions(files: ZipFileInfo[], companyId: number): Promise<PeriodCollision[]> {
  const periodRepo = RepositoryFactory.getPeriodRepository();
  const collisions: PeriodCollision[] = [];

  for (const file of files) {
    const availablePeriods = await periodRepo.getAvailablePeriods(companyId, file.type);

    const existingPeriod = availablePeriods.find((p) => p.code === file.period && p.hasData);

    if (existingPeriod) {
      collisions.push({
        period: file.period,
        type: file.type,
        existingRecordCount: existingPeriod.recordCount || 0,
        declared: Boolean(existingPeriod.declared)
      });
    }
  }

  return collisions;
}

async function parseZipFile(file: ZipFileInfo): Promise<ImportResult<SalesInvoice | PurchaseInvoice>> {
  const isTxt = file.path.toLowerCase().endsWith('.txt');
  if (file.type === 'sales') {
    const { importSalesCSV, importSalesTXT } = await import('@/features/sales/lib/sales-import');
    return (isTxt ? importSalesTXT : importSalesCSV)(file.content);
  }
  const { importPurchasesCSV, importPurchasesTXT } = await import('@/features/purchases/lib/purchases-import');
  return (isTxt ? importPurchasesTXT : importPurchasesCSV)(file.content);
}

/** RUCs across the ZIP that are not the company's, to ask before mixing another taxpayer's books in. */
export async function findForeignRucs(files: ZipFileInfo[], companyRuc: string): Promise<string[]> {
  const found = new Set<string>();
  for (const file of files) {
    const parsed = await parseZipFile(file);
    foreignRucs(parsed.data, companyRuc).forEach((ruc) => found.add(ruc));
  }
  return [...found];
}

export async function importValidatedFiles(
  files: ZipFileInfo[],
  companyId: number,
  overwriteDecisions: Map<string, 'overwrite' | 'append'>
): Promise<BulkImportResult> {
  const result: BulkImportResult = {
    success: false,
    filesProcessed: 0,
    recordsImported: 0,
    recordsSkipped: 0,
    errors: [],
    periodCollisions: []
  };

  for (const file of files) {
    try {
      const parsed = await parseZipFile(file);
      if (!parsed.success || !parsed.data) {
        result.errors.push({
          filePath: file.path,
          error: parsed.errors?.[0] || `Error al importar ${file.type === 'sales' ? 'ventas' : 'compras'}`
        });
        continue;
      }

      const repo =
        file.type === 'sales' ? RepositoryFactory.getSalesRepository() : RepositoryFactory.getPurchasesRepository();
      let saved = parsed.data;
      if (overwriteDecisions.get(`${file.period}-${file.type}`) === 'append') {
        // Only vouchers the period lacks go in, so re-importing a month never duplicates it.
        const existing = await repo.getAll(companyId, file.period);
        const split = splitByExisting(file.type, existing, parsed.data);
        saved = split.fresh;
        result.recordsSkipped += split.repeated.length;
        await repo.appendRecords(companyId, file.period, saved as SalesInvoice[] & PurchaseInvoice[]);
      } else {
        // replacePeriodRecords deletes the period's existing records first.
        await repo.replacePeriodRecords(companyId, file.period, saved as SalesInvoice[] & PurchaseInvoice[]);
      }
      result.recordsImported += saved.length;
      emitDataImported(file.type, file.period, saved.length, 'bulk-zip');
      result.filesProcessed++;
    } catch (error) {
      result.errors.push({
        filePath: file.path,
        error: `Error al procesar ${file.path}: ${error instanceof Error ? error.message : 'Error desconocido'}`
      });
    }
  }

  result.success = result.errors.length === 0 && result.filesProcessed > 0;
  return result;
}
