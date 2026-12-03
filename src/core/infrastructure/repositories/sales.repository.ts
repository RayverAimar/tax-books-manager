import { DatabaseService } from '../database/database.service';
import { InvoiceQueryBuilder } from './invoice-query';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type {
  SalesRepository as ISalesRepository,
  InvoicePageQuery,
  InvoiceSummary
} from '@/core/domain/repositories/invoice.repository';
import type { PeriodRepository } from '@/core/domain/repositories';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { queryCache } from '@/shared/lib/cache/query-cache';
import { SALES_RECORD_COLUMNS, SALES_BATCH_SIZE, SQLITE_MAX_VARIABLES } from '@/shared/constants/database.constants';
import {
  SALES_TOTAL_FIELDS,
  SALES_TABLE_COLUMNS_MAPPING,
  SALES_ALLOWED_FIELDS,
  SALES_SUNAT_COLUMNS_MAPPING,
  type CreatableSalesInvoice
} from '@/shared/constants/field-registry';
import { camelToSnake } from '@/shared/lib/utils/case-converter';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';

export class SalesRepository implements ISalesRepository {
  private db: DatabaseService;
  private periodRepo: PeriodRepository;
  private query: InvoiceQueryBuilder;

  constructor() {
    this.db = DatabaseService.getInstance();
    this.periodRepo = RepositoryFactory.getPeriodRepository();
    this.query = new InvoiceQueryBuilder(this.db, {
      table: 'sales_records',
      fields: SALES_TABLE_COLUMNS_MAPPING,
      totalFields: SALES_TOTAL_FIELDS
    });
  }

  async create(companyId: number, periodCode: string, invoice: CreatableSalesInvoice): Promise<SalesInvoice> {
    if (!PeriodUtils.isValidPeriodCode(periodCode)) {
      throw new Error('Código de periodo inválido');
    }

    const newId = await this.db.transaction(async () => {
      const result = await this.insertOne(companyId, periodCode, invoice);
      await this.refreshPeriodMetadata(companyId, periodCode);
      return result.lastInsertId as number;
    });

    this.invalidateCache(companyId, periodCode);

    const created = await this.getById(newId, companyId);
    if (!created) {
      throw new Error('Failed to retrieve created record');
    }
    return created;
  }

  private async insertOne(companyId: number, periodCode: string, invoice: CreatableSalesInvoice) {
    return this.db.execute(
      `INSERT INTO sales_records (
        company_id, ruc, business_name, period,
        sunat_correlative,
        issue_date, due_date,
        voucher_type, voucher_series, voucher_number, voucher_end_number,
        customer_doc_type, customer_doc_number, customer_name,
        export_value, taxable_base, taxable_base_discount,
        vat_amount, vat_discount, exempt_amount, unaffected_amount,
        selective_consumption_tax, rice_vat_base, rice_vat, plastic_bag_tax,
        other_taxes, total_amount,
        currency, exchange_rate,
        modified_voucher_date, modified_voucher_type,
        modified_voucher_series, modified_voucher_number,
        attribution_project_id, note_type, voucher_status,
        fob_shipped_value, free_operations_value, operation_type,
        dam_cp, free_use_field, vat_percentage
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )`,
      [
        companyId,
        this.formatText(invoice.ruc),
        this.formatText(invoice.businessName),
        periodCode,
        this.formatText(invoice.sunatCorrelative),
        invoice.issueDate || null,
        invoice.dueDate || null,
        this.formatText(invoice.voucherType),
        this.formatText(invoice.voucherSeries),
        this.formatText(invoice.voucherNumber),
        this.formatText(invoice.voucherEndNumber),
        this.formatText(invoice.customerDocType),
        this.formatText(invoice.customerDocNumber),
        this.formatText(invoice.customerName),
        this.formatNumeric(invoice.exportValue),
        this.formatNumeric(invoice.taxableBase),
        this.formatNumeric(invoice.taxableBaseDiscount),
        this.formatNumeric(invoice.vatAmount),
        this.formatNumeric(invoice.vatDiscount),
        this.formatNumeric(invoice.exemptAmount),
        this.formatNumeric(invoice.unaffectedAmount),
        this.formatNumeric(invoice.selectiveConsumptionTax),
        this.formatNumeric(invoice.riceVatBase),
        this.formatNumeric(invoice.riceVat),
        this.formatNumeric(invoice.plasticBagTax),
        this.formatNumeric(invoice.otherTaxes),
        this.formatNumeric(invoice.totalAmount),
        this.formatText(invoice.currency),
        this.formatNumeric(invoice.exchangeRate, 4),
        invoice.modifiedVoucherDate || null,
        this.formatText(invoice.modifiedVoucherType),
        this.formatText(invoice.modifiedVoucherSeries),
        this.formatText(invoice.modifiedVoucherNumber),
        this.formatText(invoice.attributionProjectId),
        this.formatText(invoice.noteType),
        this.formatText(invoice.voucherStatus),
        this.formatNumeric(invoice.fobShippedValue),
        this.formatNumeric(invoice.freeOperationsValue),
        this.formatText(invoice.operationType),
        this.formatText(invoice.damCp),
        this.formatText(invoice.freeUseField),
        this.formatNumeric(invoice.vatPercentage, 2)
      ]
    );
  }

  // Must run inside a transaction to avoid race conditions.
  private async refreshPeriodMetadata(companyId: number, periodCode: string): Promise<void> {
    const rows = await this.db.select<{ count: number; total: number | null }>(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
         FROM sales_records
        WHERE company_id = ? AND period = ?`,
      [companyId, periodCode]
    );
    const { count, total } = rows[0] ?? { count: 0, total: 0 };
    await this.periodRepo.update(companyId, periodCode, 'sales', count, total ?? 0);
  }

  // Inserted in chunks of 100 (42 columns) to stay under SQLite's parameter limit.
  async bulkCreate(companyId: number, periodCode: string, records: SalesInvoice[]): Promise<void> {
    if (records.length === 0) {
      return;
    }

    const chunkSize = SALES_BATCH_SIZE;

    for (let i = 0; i < records.length; i += chunkSize) {
      const chunk = records.slice(i, i + chunkSize);

      if (chunk.length === 0) continue;

      const placeholders = chunk.map(() => `(${Array(SALES_RECORD_COLUMNS).fill('?').join(', ')})`).join(',');

      const values: unknown[] = [];
      for (const record of chunk) {
        values.push(
          companyId,
          this.formatText(record.ruc),
          this.formatText(record.businessName),
          periodCode,
          this.formatText(record.sunatCorrelative),
          record.issueDate || null,
          record.dueDate || null,
          this.formatText(record.voucherType),
          this.formatText(record.voucherSeries),
          this.formatText(record.voucherNumber),
          this.formatText(record.voucherEndNumber),
          this.formatText(record.customerDocType),
          this.formatText(record.customerDocNumber),
          this.formatText(record.customerName),
          this.formatNumeric(record.exportValue),
          this.formatNumeric(record.taxableBase),
          this.formatNumeric(record.taxableBaseDiscount),
          this.formatNumeric(record.vatAmount),
          this.formatNumeric(record.vatDiscount),
          this.formatNumeric(record.exemptAmount),
          this.formatNumeric(record.unaffectedAmount),
          this.formatNumeric(record.selectiveConsumptionTax),
          this.formatNumeric(record.riceVatBase),
          this.formatNumeric(record.riceVat),
          this.formatNumeric(record.plasticBagTax),
          this.formatNumeric(record.otherTaxes),
          this.formatNumeric(record.totalAmount),
          this.formatText(record.currency),
          this.formatNumeric(record.exchangeRate, 4),
          record.modifiedVoucherDate || null,
          this.formatText(record.modifiedVoucherType),
          this.formatText(record.modifiedVoucherSeries),
          this.formatText(record.modifiedVoucherNumber),
          this.formatText(record.attributionProjectId),
          this.formatText(record.noteType),
          this.formatText(record.voucherStatus),
          this.formatNumeric(record.fobShippedValue),
          this.formatNumeric(record.freeOperationsValue),
          this.formatText(record.operationType),
          this.formatText(record.damCp),
          this.formatText(record.freeUseField),
          this.formatNumeric(record.vatPercentage, 2)
        );
      }

      await this.db.execute(
        `INSERT INTO sales_records (
          company_id, ruc, business_name, period,
          sunat_correlative,
          issue_date, due_date,
          voucher_type, voucher_series, voucher_number, voucher_end_number,
          customer_doc_type, customer_doc_number, customer_name,
          export_value, taxable_base, taxable_base_discount,
          vat_amount, vat_discount, exempt_amount, unaffected_amount,
          selective_consumption_tax, rice_vat_base, rice_vat, plastic_bag_tax,
          other_taxes, total_amount,
          currency, exchange_rate,
          modified_voucher_date, modified_voucher_type,
          modified_voucher_series, modified_voucher_number,
          attribution_project_id, note_type, voucher_status,
          fob_shipped_value, free_operations_value, operation_type,
          dam_cp, free_use_field, vat_percentage
        ) VALUES ${placeholders}`,
        values
      );
    }

    this.invalidateCache(companyId, periodCode);
  }

  // Destructive: existing period records are permanently deleted.
  async replacePeriodRecords(companyId: number, periodCode: string, records: SalesInvoice[]): Promise<void> {
    if (!PeriodUtils.isValidPeriodCode(periodCode)) {
      throw new Error('Código de periodo inválido');
    }

    await this.db.transaction(async () => {
      await this.deleteByPeriod(companyId, periodCode);

      if (records.length > 0) {
        await this.bulkCreate(companyId, periodCode, records);

        const totalAmount = records.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
        await this.periodRepo.update(companyId, periodCode, 'sales', records.length, totalAmount);
      }
    });
  }

  async getAll(companyId: number, periodCode: string): Promise<SalesInvoice[]> {
    const records = await this.db.select<Record<string, unknown>>(
      `SELECT * FROM sales_records
       WHERE company_id = ? AND period = ?
       ORDER BY id`,
      [companyId, periodCode]
    );

    return records.map(this.mapRecordToInvoice);
  }

  async getById(id: number, companyId: number): Promise<SalesInvoice | null> {
    const records = await this.db.select<Record<string, unknown>>(
      `SELECT * FROM sales_records WHERE id = ? AND company_id = ?`,
      [id, companyId]
    );

    if (records.length === 0) {
      return null;
    }

    return this.mapRecordToInvoice(records[0]);
  }

  async updateField(
    companyId: number,
    periodCode: string,
    recordId: number,
    fieldName: string,
    value: string | number | null
  ): Promise<void> {
    const dbColumnName = camelToSnake(fieldName);

    if (!this.isAllowedField(fieldName)) {
      throw new Error(`Invalid field name: ${fieldName}. Field not allowed for updates.`);
    }

    const formattedValue = this.formatValueByType(value, fieldName);

    const result = await this.db.execute(
      `UPDATE sales_records
       SET ${dbColumnName} = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND company_id = ? AND period = ?`,
      [formattedValue, recordId, companyId, periodCode]
    );

    if (result.rowsAffected === 0) {
      throw new Error('Registro no encontrado o sin permisos para actualizarlo');
    }

    this.invalidateCache(companyId, periodCode);
  }

  // Single UPDATE for related fields, e.g. editing taxableBase recalculates vatAmount, totalAmount and vatPercentage.
  async updateFields(
    companyId: number,
    periodCode: string,
    recordId: number,
    fields: Record<string, string | number | null>
  ): Promise<void> {
    const fieldNames = Object.keys(fields);
    for (const field of fieldNames) {
      if (!this.isAllowedField(field)) {
        throw new Error(`Invalid field name: ${field}. Field not allowed for updates.`);
      }
    }

    const setClauses = fieldNames.map((f) => `${camelToSnake(f)} = ?`);
    setClauses.push('updated_at = CURRENT_TIMESTAMP');
    const setClause = setClauses.join(', ');

    const values = fieldNames.map((field) => this.formatValueByType(fields[field], field));

    const result = await this.db.execute(
      `UPDATE sales_records
       SET ${setClause}
       WHERE id = ? AND company_id = ? AND period = ?`,
      [...values, recordId, companyId, periodCode]
    );

    if (result.rowsAffected === 0) {
      throw new Error('Registro no encontrado o sin permisos para actualizarlo');
    }

    this.invalidateCache(companyId, periodCode);
  }

  async update(
    companyId: number,
    periodCode: string,
    recordId: number,
    invoice: Partial<SalesInvoice>
  ): Promise<SalesInvoice> {
    // Intersect with the allowed-fields whitelist: drops system fields (id, createdAt, updatedAt) and unknown keys.
    const fields: Record<string, string | number | null> = {};
    for (const fieldName of SALES_ALLOWED_FIELDS) {
      const value = invoice[fieldName as keyof SalesInvoice];
      if (value !== undefined) {
        fields[fieldName] = value as string | number | null;
      }
    }

    await this.updateFields(companyId, periodCode, recordId, fields);

    const updated = await this.getById(recordId, companyId);
    if (!updated) {
      throw new Error('Failed to retrieve updated record');
    }

    return updated;
  }

  async delete(companyId: number, periodCode: string, recordId: number): Promise<void> {
    await this.db.transaction(async () => {
      const result = await this.db.execute(`DELETE FROM sales_records WHERE id = ? AND company_id = ? AND period = ?`, [
        recordId,
        companyId,
        periodCode
      ]);

      if (result.rowsAffected === 0) {
        throw new Error('Registro no encontrado o sin permisos para eliminarlo');
      }

      await this.refreshPeriodMetadata(companyId, periodCode);
    });

    this.invalidateCache(companyId, periodCode);
  }

  async deleteMany(companyId: number, periodCode: string, recordIds: number[]): Promise<void> {
    if (recordIds.length === 0) return;
    const chunkSize = SQLITE_MAX_VARIABLES - 2;

    await this.db.transaction(async () => {
      for (let i = 0; i < recordIds.length; i += chunkSize) {
        const chunk = recordIds.slice(i, i + chunkSize);
        const idParams = chunk.map(() => '?').join(', ');
        await this.db.execute(`DELETE FROM sales_records WHERE company_id = ? AND period = ? AND id IN (${idParams})`, [
          companyId,
          periodCode,
          ...chunk
        ]);
      }
      await this.refreshPeriodMetadata(companyId, periodCode);
    });

    this.invalidateCache(companyId, periodCode);
  }

  async appendRecords(companyId: number, periodCode: string, records: SalesInvoice[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.transaction(async () => {
      await this.bulkCreate(companyId, periodCode, records);
      await this.refreshPeriodMetadata(companyId, periodCode);
    });
    this.invalidateCache(companyId, periodCode);
  }

  async findPage(companyId: number, periodCode: string, query: InvoicePageQuery): Promise<SalesInvoice[]> {
    const rows = await this.query.page(companyId, periodCode, query);
    return rows.map((row) => this.mapRecordToInvoice(row));
  }

  summarize(companyId: number, periodCode: string, search: string): Promise<InvoiceSummary> {
    return this.query.summary(companyId, periodCode, search);
  }

  findIds(companyId: number, periodCode: string, search: string): Promise<number[]> {
    return this.query.ids(companyId, periodCode, search);
  }

  async deleteByPeriod(companyId: number, periodCode: string): Promise<void> {
    // DELETE and the metadata update must be atomic: if the second fails, the deleted records would leave
    // Period with record_count > 0 and no rows behind it.
    await this.db.transaction(async () => {
      await this.db.execute(`DELETE FROM sales_records WHERE company_id = ? AND period = ?`, [companyId, periodCode]);
      await this.periodRepo.update(companyId, periodCode, 'sales', 0, 0);
    });

    this.invalidateCache(companyId, periodCode);
  }

  private mapRecordToInvoice = (row: Record<string, unknown>): SalesInvoice => {
    return {
      id: row.id as number,
      ruc: row.ruc as string,
      businessName: row.business_name as string | null,
      period: row.period as string,
      sunatCorrelative: row.sunat_correlative as string,
      issueDate: row.issue_date as string,
      dueDate: row.due_date as string | null,
      voucherType: row.voucher_type as string,
      voucherSeries: row.voucher_series as string,
      voucherNumber: row.voucher_number as string,
      voucherEndNumber: row.voucher_end_number as string | null,
      customerDocType: row.customer_doc_type as string,
      customerDocNumber: row.customer_doc_number as string,
      customerName: row.customer_name as string,
      exportValue: row.export_value !== null ? parseFloat(row.export_value as string) : null,
      taxableBase: row.taxable_base !== null ? parseFloat(row.taxable_base as string) : null,
      taxableBaseDiscount: row.taxable_base_discount !== null ? parseFloat(row.taxable_base_discount as string) : null,
      vatAmount: row.vat_amount !== null ? parseFloat(row.vat_amount as string) : null,
      vatDiscount: row.vat_discount !== null ? parseFloat(row.vat_discount as string) : null,
      exemptAmount: row.exempt_amount !== null ? parseFloat(row.exempt_amount as string) : null,
      unaffectedAmount: row.unaffected_amount !== null ? parseFloat(row.unaffected_amount as string) : null,
      selectiveConsumptionTax:
        row.selective_consumption_tax !== null ? parseFloat(row.selective_consumption_tax as string) : null,
      riceVatBase: row.rice_vat_base !== null ? parseFloat(row.rice_vat_base as string) : null,
      riceVat: row.rice_vat !== null ? parseFloat(row.rice_vat as string) : null,
      plasticBagTax: row.plastic_bag_tax !== null ? parseFloat(row.plastic_bag_tax as string) : null,
      otherTaxes: row.other_taxes !== null ? parseFloat(row.other_taxes as string) : null,
      totalAmount: row.total_amount !== null ? parseFloat(row.total_amount as string) : null,
      currency: row.currency as string,
      exchangeRate: row.exchange_rate !== null ? parseFloat(row.exchange_rate as string) : null,
      modifiedVoucherDate: row.modified_voucher_date as string | null,
      modifiedVoucherType: row.modified_voucher_type as string | null,
      modifiedVoucherSeries: row.modified_voucher_series as string | null,
      modifiedVoucherNumber: row.modified_voucher_number as string | null,
      attributionProjectId: row.attribution_project_id as string | null,
      noteType: row.note_type as string | null,
      voucherStatus: row.voucher_status as string | null,
      fobShippedValue: row.fob_shipped_value !== null ? parseFloat(row.fob_shipped_value as string) : null,
      freeOperationsValue: row.free_operations_value !== null ? parseFloat(row.free_operations_value as string) : null,
      operationType: row.operation_type as string | null,
      damCp: row.dam_cp as string | null,
      freeUseField: row.free_use_field as string | null,
      vatPercentage: row.vat_percentage !== null ? parseFloat(row.vat_percentage as string) : null,
      createdAt: row.created_at ? new Date(row.created_at as string) : new Date(),
      updatedAt: row.updated_at ? new Date(row.updated_at as string) : new Date()
    } as SalesInvoice;
  };

  private isAllowedField(fieldName: string): boolean {
    return (SALES_ALLOWED_FIELDS as readonly string[]).includes(fieldName);
  }

  // Numeric fields honor `exportDecimals` from the field registry (Tipo de Cambio = 3, amounts = 2).
  private formatValueByType(value: string | number | null | undefined, fieldName?: string): string | number | null {
    if (typeof value === 'number') {
      const mapping = fieldName ? SALES_SUNAT_COLUMNS_MAPPING.find((m) => m.tsField === fieldName) : undefined;
      const decimals = mapping?.exportDecimals ?? 2;
      return value.toFixed(decimals);
    } else if (value === '' || value === undefined) {
      return null;
    }
    return value;
  }

  private formatNumeric(value: number | null | undefined, decimals: number = 2): string | null {
    if (value === null || value === undefined) {
      return null;
    }

    const numValue = typeof value === 'number' ? value : Number(value);

    if (isNaN(numValue)) {
      return null;
    }

    return numValue.toFixed(decimals);
  }

  private formatText(value: string | null | undefined): string | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    return value;
  }

  private invalidateCache(companyId: number, periodCode: string): void {
    const year = parseInt(periodCode.substring(0, 4));
    queryCache.invalidateSales(companyId);
    queryCache.invalidatePeriod(companyId, periodCode);
    queryCache.invalidateYear(companyId, year);
  }
}
