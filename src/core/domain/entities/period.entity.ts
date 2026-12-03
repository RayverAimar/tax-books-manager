import { BUSINESS } from '@/shared/constants/validation.constants';
import type { InvoiceType } from '@/shared/types/invoice.types';

/** Summary of the last check of a declared month against the file SIRE registered. */
export interface SireCheck {
  checkedAt: Date;
  fileName: string;
  recordCount: number;
  totalAmount: number;
  /** Differences left unresolved; 0 means the book matches SIRE. */
  pending: number;
}

export interface Period {
  id: number;
  companyId: number;
  code: string; // YYYYMM
  type: InvoiceType;
  hasData: boolean;
  recordCount: number;
  totalAmount: number;
  lastModified: Date | null;
  declared: boolean;
  declaredAt: Date | null;
  sireCheck: SireCheck | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePeriodDto {
  companyId: number;
  code: string;
  type: InvoiceType;
}

export interface AvailablePeriod {
  code: string;
  label: string;
  year: number;
  month: number;
  hasData: boolean;
  declared?: boolean;
  sireCheck?: SireCheck | null;
  recordCount?: number;
  lastModified?: Date;
}

export class PeriodUtils {
  private static readonly MONTHS = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre'
  ];

  static getAvailablePeriods(): Omit<AvailablePeriod, 'hasData' | 'recordCount' | 'lastModified'>[] {
    const periods: Omit<AvailablePeriod, 'hasData' | 'recordCount' | 'lastModified'>[] = [];

    const startDate = new Date(BUSINESS.START_YEAR, BUSINESS.START_MONTH - 1, 1);

    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() - 1);

    const current = new Date(startDate);
    while (current <= endDate) {
      const year = current.getFullYear();
      const month = current.getMonth();
      const code = `${year}${String(month + 1).padStart(2, '0')}`;
      const label = `${this.MONTHS[month]} ${year}`;

      periods.push({
        code,
        label,
        year,
        month: month + 1
      });

      current.setMonth(current.getMonth() + 1);
    }

    return periods.reverse();
  }

  static formatPeriodLabel(code: string): string {
    if (!/^\d{6}$/.test(code)) {
      return code;
    }

    const year = code.substring(0, 4);
    const month = parseInt(code.substring(4, 6)) - 1;

    if (month < 0 || month > 11) {
      return code;
    }

    return `${this.MONTHS[month]} ${year}`;
  }

  static getCurrentPeriodCode(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}${month}`;
  }

  /** @deprecated Use getLastValidPeriod() instead for tax declarations */
  static getCurrentPeriod(): string {
    return this.getCurrentPeriodCode();
  }

  /** Last closed month, the most recent period that can be declared to SUNAT. */
  static getLastValidPeriod(): string {
    const now = new Date();
    now.setMonth(now.getMonth() - 1);
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}${month}`;
  }

  static isValidPeriodCode(code: string): boolean {
    if (!/^\d{6}$/.test(code)) {
      return false;
    }

    const year = parseInt(code.substring(0, 4));
    const month = parseInt(code.substring(4, 6));

    return year >= BUSINESS.START_YEAR && year <= 2050 && month >= 1 && month <= 12;
  }
}
