import type { InvoiceType } from '@/shared/types/invoice.types';

export interface PeriodSummary {
  periodCode: string;
  year: number;
  month: number;
  recordCount: number;
  totalAmount: number;
  taxableBaseTotal: number;
  vatTotal: number;
  avgTransaction: number;
  maxTransaction: number;
  firstTransaction?: Date;
  lastTransaction?: Date;
}

export interface PeriodComparison {
  periodCode: string;
  type: InvoiceType;
  totalAmount: number;
  delta1Month?: number;
  delta3Months?: number;
  delta6Months?: number;
  delta12Months?: number;
  prev1Month?: number;
  prev3Months?: number;
  prev6Months?: number;
  prev12Months?: number;
}

export interface YearlySummary {
  year: number;
  salesTotal: number;
  salesTaxableBase: number;
  salesVat: number;
  salesMonths: number;
  purchasesTotal: number;
  purchasesTaxableBase: number;
  purchasesVat: number;
  purchasesMonths: number;
  netTotal: number;
}

export interface DashboardMetrics {
  currentPeriod: PeriodSummary | null;
  previousPeriod: PeriodSummary | null;
  yearToDate: YearlySummary | null;
  monthlyTrend: PeriodSummary[];
  periodComparison: PeriodComparison | null;
}

export interface TopEntity {
  documentNumber: string;
  name: string;
  transactionCount: number;
  totalAmount: number;
  avgAmount: number;
}

export interface DocumentDistribution {
  documentType: string;
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface TaxSummary {
  taxableBase: number;
  vatTotal: number;
  grandTotal: number;
  recordCount: number;
  exemptTotal?: number;
  unaffectedTotal?: number;
  exportTotal?: number;
  nonTaxableTotal?: number;
}

export interface AnalyticsRepository {
  getPeriodSummary(companyId: number, periodCode: string, type: InvoiceType): Promise<PeriodSummary | null>;

  getPeriodComparison(companyId: number, periodCode: string, type: InvoiceType): Promise<PeriodComparison | null>;

  getYearlySummary(companyId: number, year: number): Promise<YearlySummary | null>;

  getMonthlyTrend(companyId: number, year: number, type: InvoiceType): Promise<PeriodSummary[]>;

  getDashboardMetrics(companyId: number, periodCode: string, type: InvoiceType): Promise<DashboardMetrics>;

  getTopClients(companyId: number, periodCode: string, limit?: number): Promise<TopEntity[]>;

  getTopSuppliers(companyId: number, periodCode: string, limit?: number): Promise<TopEntity[]>;

  getDocumentDistribution(companyId: number, periodCode: string, type: InvoiceType): Promise<DocumentDistribution[]>;

  getTaxSummary(companyId: number, periodCode: string, type: InvoiceType): Promise<TaxSummary | null>;
}
