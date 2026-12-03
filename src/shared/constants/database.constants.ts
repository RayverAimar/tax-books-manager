/** company_id + 40 SUNAT fields + vat_percentage; excludes id, year, created_at, updated_at. */
export const SALES_RECORD_COLUMNS = 42;

/** company_id + 80 SUNAT fields + vat_percentage; excludes id, year, created_at, updated_at. */
export const PURCHASE_RECORD_COLUMNS = 82;

/** SQLITE_MAX_VARIABLE_NUMBER of the SQLite 3.46 bundled by tauri-plugin-sql (libsqlite3-sys). */
export const SQLITE_MAX_VARIABLES = 32766;

export const SALES_BATCH_SIZE = Math.floor(SQLITE_MAX_VARIABLES / SALES_RECORD_COLUMNS);
export const PURCHASES_BATCH_SIZE = Math.floor(SQLITE_MAX_VARIABLES / PURCHASE_RECORD_COLUMNS);
