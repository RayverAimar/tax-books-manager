import type { Period, CreatePeriodDto, AvailablePeriod, SireCheck } from '../entities/period.entity';

export interface PeriodRepository {
  getAvailablePeriods(companyId: number, type: 'sales' | 'purchases'): Promise<AvailablePeriod[]>;

  getOrCreatePeriod(dto: CreatePeriodDto): Promise<Period>;

  /** Throws if the period does not exist. */
  getById(id: number): Promise<Period>;

  /** Called by the invoice repositories after every write to keep the periods table in sync. */
  update(
    companyId: number,
    periodCode: string,
    type: 'sales' | 'purchases',
    recordCount: number,
    totalAmount: number
  ): Promise<void>;

  /** Marks the period as declared to SUNAT; writes to a declared period should warn the user. */
  setDeclared(companyId: number, periodCode: string, type: 'sales' | 'purchases', declared: boolean): Promise<void>;

  saveSireCheck(
    companyId: number,
    periodCode: string,
    type: 'sales' | 'purchases',
    check: Omit<SireCheck, 'checkedAt'>
  ): Promise<SireCheck>;
}
