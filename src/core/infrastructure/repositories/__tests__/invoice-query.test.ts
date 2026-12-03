import { describe, it, expect, beforeEach } from 'vitest';
import { InvoiceQueryBuilder } from '../invoice-query';
import { initTestDb, mockHandler } from '@/test/helpers/repo';
import { getSelectCalls } from '@/test/helpers/db';
import type { DatabaseService } from '@/core/infrastructure/database/database.service';

const spec = {
  table: 'purchase_records' as const,
  fields: [
    { tsField: 'supplierName', dbColumn: 'supplier_name', dataType: 'string' as const },
    { tsField: 'issueDate', dbColumn: 'issue_date', dataType: 'date' as const },
    { tsField: 'totalAmount', dbColumn: 'total_amount', dataType: 'float' as const },
    { tsField: 'freeUseField1', dbColumn: 'free_use_field_1', dataType: 'string' as const }
  ],
  totalFields: ['totalAmount', 'freeUseField1']
};

const existingColumns = ['id', 'company_id', 'period', 'supplier_name', 'issue_date', 'total_amount'];

describe('InvoiceQueryBuilder', () => {
  let db: DatabaseService;
  let builder: InvoiceQueryBuilder;

  beforeEach(async () => {
    db = await initTestDb();
    builder = new InvoiceQueryBuilder(db, spec);
    mockHandler((sql) => {
      if (sql.includes('pragma_table_info')) return existingColumns.map((name) => ({ name }));
      if (sql.includes('COUNT(*)')) return [{ count: 3, t0: 354 }];
      return [];
    });
  });

  const lastSelect = () => getSelectCalls()[getSelectCalls().length - 1];

  it('pide una página del período sin búsqueda ni orden', async () => {
    await builder.page(1, '202510', { offset: 400, limit: 200, search: '', sort: null });
    expect(lastSelect().sql).toContain('WHERE company_id = ? AND period = ? ORDER BY id LIMIT ? OFFSET ?');
    expect(lastSelect().params).toEqual([1, '202510', 200, 400]);
  });

  it('busca en columnas existentes como se ven en la tabla, en minúsculas ASCII', async () => {
    await builder.page(1, '202510', { offset: 0, limit: 200, search: ' Proveedor ÑA ', sort: null });
    const { sql, params } = lastSelect();
    expect(sql).toContain("supplier_name, strftime('%d/%m/%Y', issue_date), printf('%.2f', total_amount)");
    expect(sql).not.toContain('free_use_field_1');
    expect(params).toEqual([1, '202510', 'proveedor Ña', 200, 0]);
  });

  it('un monto copiado de la tabla con separador de miles se encuentra; las comas de texto se mantienen', async () => {
    await builder.page(1, '202510', { offset: 0, limit: 200, search: '12,345,678.90', sort: null });
    expect(lastSelect().params[2]).toBe('12345678.90');
    await builder.page(1, '202510', { offset: 0, limit: 200, search: 'PERU, S.A.', sort: null });
    expect(lastSelect().params[2]).toBe('peru, s.a.');
  });

  it('ordena por la columna pedida con los vacíos al final y desempata por id', async () => {
    await builder.page(1, '202510', { offset: 0, limit: 200, search: '', sort: { field: 'totalAmount', desc: true } });
    expect(lastSelect().sql).toContain('ORDER BY total_amount IS NULL, total_amount DESC, id DESC');
  });

  it('ignora un orden por un campo que la tabla no tiene', async () => {
    await builder.page(1, '202510', {
      offset: 0,
      limit: 200,
      search: '',
      sort: { field: 'freeUseField1', desc: false }
    });
    expect(lastSelect().sql).toContain('ORDER BY id LIMIT');
  });

  it('totaliza solo columnas existentes y devuelve el conteo', async () => {
    const summary = await builder.summary(1, '202510', '');
    expect(lastSelect().sql).toContain('COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS t0');
    expect(summary).toEqual({ count: 3, totals: { totalAmount: 354 } });
  });

  it('lee el esquema de la tabla una sola vez', async () => {
    await builder.summary(1, '202510', 'a');
    await builder.page(1, '202510', { offset: 0, limit: 10, search: 'b', sort: null });
    expect(getSelectCalls().filter((c) => c.sql.includes('pragma_table_info'))).toHaveLength(1);
  });
});
