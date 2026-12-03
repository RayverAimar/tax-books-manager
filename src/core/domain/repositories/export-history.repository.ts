import type { InvoiceType, ExportFormat } from '@/shared/types/invoice.types';

/**
 * Exported SUNAT file, saved on every successful TXT/CSV export so the taxpayer can prove by `file_hash` (SHA-256)
 * which exact file was submitted if SUNAT disputes it.
 */
export interface ExportHistoryEntry {
  id: number;
  companyId: number;
  type: InvoiceType;
  period: string;
  format: ExportFormat;
  opportunity: string | null;
  correlative: string | null;
  recordCount: number;
  fileName: string;
  filePath: string;
  fileHash: string;
  createdAt: Date;
}

export type CreateExportHistoryDto = Omit<ExportHistoryEntry, 'id' | 'createdAt'>;

export interface ExportHistoryRepository {
  create(dto: CreateExportHistoryDto): Promise<ExportHistoryEntry>;
  listByCompany(companyId: number, limit?: number): Promise<ExportHistoryEntry[]>;

  /** Every export of one book and period, newest first: what SIRE already received for it. */
  listForPeriod(companyId: number, type: InvoiceType, period: string): Promise<ExportHistoryEntry[]>;
}
