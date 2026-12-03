import { DatabaseService } from '../database/database.service';
import type { Period, CreatePeriodDto, AvailablePeriod, SireCheck } from '@/core/domain/entities/period.entity';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import type { PeriodRepository as PeriodRepositoryContract } from '@/core/domain/repositories';
import { getCurrentTimestamp } from '@/shared/lib/formatters/date';

function sireCheckOf(row: Record<string, unknown>): SireCheck | null {
  if (!row.sire_checked_at) return null;
  return {
    checkedAt: new Date(row.sire_checked_at as string),
    fileName: (row.sire_file_name as string) ?? '',
    recordCount: Number(row.sire_record_count ?? 0),
    totalAmount: Number(row.sire_total_amount ?? 0),
    pending: Number(row.sire_pending ?? 0)
  };
}

export class PeriodRepository implements PeriodRepositoryContract {
  private db: DatabaseService;

  constructor() {
    this.db = DatabaseService.getInstance();
  }

  async getAvailablePeriods(companyId: number, type: 'sales' | 'purchases'): Promise<AvailablePeriod[]> {
    const availablePeriods = PeriodUtils.getAvailablePeriods();

    const periodsWithData = await this.db.select<{
      code: string;
      record_count: number;
      last_modified: string;
      declared: number;
      sire_checked_at: string | null;
    }>(
      `SELECT code, record_count, last_modified, declared,
              sire_checked_at, sire_file_name, sire_record_count, sire_total_amount, sire_pending
       FROM periods
       WHERE company_id = ? AND type = ? AND has_data = 1`,
      [companyId, type]
    );

    const dataMap = new Map(
      periodsWithData.map((p) => [
        p.code,
        {
          recordCount: p.record_count,
          lastModified: p.last_modified ? new Date(p.last_modified) : undefined,
          declared: Boolean(p.declared),
          sireCheck: sireCheckOf(p as unknown as Record<string, unknown>)
        }
      ])
    );

    return availablePeriods.map((period) => ({
      ...period,
      hasData: dataMap.has(period.code),
      declared: dataMap.get(period.code)?.declared,
      sireCheck: dataMap.get(period.code)?.sireCheck,
      recordCount: dataMap.get(period.code)?.recordCount,
      lastModified: dataMap.get(period.code)?.lastModified
    }));
  }

  async getOrCreatePeriod(dto: CreatePeriodDto): Promise<Period> {
    const existing = await this.db.select<Period>(
      `SELECT * FROM periods
       WHERE company_id = ? AND code = ? AND type = ?`,
      [dto.companyId, dto.code, dto.type]
    );

    if (existing.length > 0) {
      return this.mapToEntity(existing[0] as unknown as Record<string, unknown>);
    }

    const result = await this.db.execute(
      `INSERT INTO periods (company_id, code, type)
       VALUES (?, ?, ?)`,
      [dto.companyId, dto.code, dto.type]
    );

    return await this.getById(result.lastInsertId as number);
  }

  async getById(id: number): Promise<Period> {
    const results = await this.db.select<Period>(`SELECT * FROM periods WHERE id = ?`, [id]);

    if (results.length === 0) {
      throw new Error('Periodo no encontrado');
    }

    return this.mapToEntity(results[0] as unknown as Record<string, unknown>);
  }

  async update(
    companyId: number,
    periodCode: string,
    type: 'sales' | 'purchases',
    recordCount: number,
    totalAmount: number
  ): Promise<void> {
    const now = getCurrentTimestamp();
    await this.db.execute(
      `INSERT INTO periods (company_id, code, type, has_data, record_count, total_amount, last_modified, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?)
       ON CONFLICT(company_id, code, type)
       DO UPDATE SET
         has_data = 1,
         record_count = excluded.record_count,
         total_amount = excluded.total_amount,
         last_modified = excluded.last_modified,
         updated_at = excluded.updated_at`,
      [companyId, periodCode, type, recordCount, totalAmount.toFixed(2), now, now]
    );
  }

  async setDeclared(
    companyId: number,
    periodCode: string,
    type: 'sales' | 'purchases',
    declared: boolean
  ): Promise<void> {
    const now = getCurrentTimestamp();
    // Undeclaring drops the SIRE check too: it described a declaration that no longer stands.
    await this.db.execute(
      `UPDATE periods
       SET declared = ?, declared_at = ?, updated_at = ?,
           sire_checked_at = CASE WHEN ? THEN sire_checked_at END,
           sire_file_name = CASE WHEN ? THEN sire_file_name END,
           sire_record_count = CASE WHEN ? THEN sire_record_count END,
           sire_total_amount = CASE WHEN ? THEN sire_total_amount END,
           sire_pending = CASE WHEN ? THEN sire_pending END
       WHERE company_id = ? AND code = ? AND type = ?`,
      [
        declared ? 1 : 0,
        declared ? now : null,
        now,
        ...Array<number>(5).fill(declared ? 1 : 0),
        companyId,
        periodCode,
        type
      ]
    );
  }

  async saveSireCheck(
    companyId: number,
    periodCode: string,
    type: 'sales' | 'purchases',
    check: Omit<SireCheck, 'checkedAt'>
  ): Promise<SireCheck> {
    const now = getCurrentTimestamp();
    await this.db.execute(
      `UPDATE periods
       SET sire_checked_at = ?, sire_file_name = ?, sire_record_count = ?, sire_total_amount = ?, sire_pending = ?,
           updated_at = ?
       WHERE company_id = ? AND code = ? AND type = ?`,
      [now, check.fileName, check.recordCount, check.totalAmount, check.pending, now, companyId, periodCode, type]
    );
    return { ...check, checkedAt: new Date(now) };
  }

  private mapToEntity(row: Record<string, unknown>): Period {
    return {
      id: row.id as number,
      companyId: row.company_id as number,
      code: row.code as string,
      type: row.type as 'sales' | 'purchases',
      hasData: Boolean(row.has_data),
      recordCount: (row.record_count as number) || 0,
      totalAmount: parseFloat((row.total_amount as string) || '0'),
      lastModified: row.last_modified ? new Date(row.last_modified as string) : null,
      declared: Boolean(row.declared),
      declaredAt: row.declared_at ? new Date(row.declared_at as string) : null,
      sireCheck: sireCheckOf(row),
      createdAt: new Date(row.created_at as string),
      updatedAt: new Date(row.updated_at as string)
    };
  }
}
