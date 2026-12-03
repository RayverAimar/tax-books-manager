import type { DatabaseService } from '../database/database.service';
import type { InvoicePageQuery, InvoiceSummary } from '@/core/domain/repositories/invoice.repository';
import type { SupportedDataType } from '@/shared/types/common.types';

interface QueryField {
  tsField: string;
  dbColumn: string;
  dataType: SupportedDataType;
}

export interface InvoiceTableSpec {
  table: 'sales_records' | 'purchase_records';
  fields: readonly QueryField[];
  totalFields: readonly string[];
}

interface Filter {
  sql: string;
  params: unknown[];
}

const SEARCH_SEPARATOR = 'char(31)';

// Text is shown as in the table: dd/mm/yyyy dates and amounts with 2 decimals.
function searchableExpression(field: QueryField): string {
  switch (field.dataType) {
    case 'date':
      return `strftime('%d/%m/%Y', ${field.dbColumn})`;
    case 'float':
      return `printf('%.2f', ${field.dbColumn})`;
    default:
      return field.dbColumn;
  }
}

// SQLite lower() only changes ASCII: the term is normalized the same way so they match.
function asciiLower(text: string): string {
  return text.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

// The table shows 1,234.56 but SQL prints 1234.56: thousands commas between digits are dropped; other commas stay.
function withoutThousands(text: string): string {
  return text.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
}

// Only columns that exist in the table schema are queried: the field registry declares some the
// table lacks, and a column name never comes from the user.
export class InvoiceQueryBuilder {
  private existingFields: Promise<QueryField[]> | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly spec: InvoiceTableSpec
  ) {}

  async page(companyId: number, periodCode: string, query: InvoicePageQuery): Promise<Record<string, unknown>[]> {
    const filter = await this.filter(companyId, periodCode, query.search);
    const orderBy = await this.orderBy(query.sort);
    return this.db.select<Record<string, unknown>>(
      `SELECT * FROM ${this.spec.table} WHERE ${filter.sql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...filter.params, query.limit, query.offset]
    );
  }

  async summary(companyId: number, periodCode: string, search: string): Promise<InvoiceSummary> {
    const filter = await this.filter(companyId, periodCode, search);
    const fields = await this.fields();
    const totalFields = fields.filter((f) => this.spec.totalFields.includes(f.tsField));
    const sums = totalFields.map((f, i) => `COALESCE(SUM(${f.dbColumn}), 0) AS t${i}`);
    const [row] = await this.db.select<Record<string, number>>(
      `SELECT ${['COUNT(*) AS count', ...sums].join(', ')} FROM ${this.spec.table} WHERE ${filter.sql}`,
      filter.params
    );
    return {
      count: row?.count ?? 0,
      totals: Object.fromEntries(totalFields.map((f, i) => [f.tsField, row?.[`t${i}`] ?? 0]))
    };
  }

  async ids(companyId: number, periodCode: string, search: string): Promise<number[]> {
    const filter = await this.filter(companyId, periodCode, search);
    const rows = await this.db.select<{ id: number }>(
      `SELECT id FROM ${this.spec.table} WHERE ${filter.sql} ORDER BY id`,
      filter.params
    );
    return rows.map((r) => r.id);
  }

  private fields(): Promise<QueryField[]> {
    this.existingFields ??= this.db
      .select<{ name: string }>('SELECT name FROM pragma_table_info(?)', [this.spec.table])
      .then((columns) => {
        const names = new Set(columns.map((c) => c.name));
        return this.spec.fields.filter((f) => names.has(f.dbColumn));
      })
      .catch((error: unknown) => {
        this.existingFields = null;
        throw error;
      });
    return this.existingFields;
  }

  private async filter(companyId: number, periodCode: string, search: string): Promise<Filter> {
    const term = withoutThousands(asciiLower(search.trim()));
    if (!term) {
      return { sql: 'company_id = ? AND period = ?', params: [companyId, periodCode] };
    }
    const fields = await this.fields();
    if (fields.length === 0) {
      return { sql: 'company_id = ? AND period = ? AND 0', params: [companyId, periodCode] };
    }
    const haystack = `lower(concat_ws(${SEARCH_SEPARATOR}, ${fields.map(searchableExpression).join(', ')}))`;
    return {
      sql: `company_id = ? AND period = ? AND instr(${haystack}, ?) > 0`,
      params: [companyId, periodCode, term]
    };
  }

  private async orderBy(sort: InvoicePageQuery['sort']): Promise<string> {
    if (!sort) return 'id';
    const field = (await this.fields()).find((f) => f.tsField === sort.field);
    if (!field) return 'id';
    const direction = sort.desc ? 'DESC' : 'ASC';
    return `${field.dbColumn} IS NULL, ${field.dbColumn} ${direction}, id ${direction}`;
  }
}
