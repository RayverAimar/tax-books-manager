import Database from '@tauri-apps/plugin-sql';
import type { QueryResult } from '@tauri-apps/plugin-sql';
import { getMigrations } from './migrations';

export class DatabaseService {
  private static instance: DatabaseService | null = null;
  private db: Database | null = null;
  private isInitialized = false;
  private isInitializing = false;
  private initPromise: Promise<void> | null = null;
  private transactionDepth = 0;

  private constructor() {}

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    if (this.isInitializing && this.initPromise) {
      return await this.initPromise;
    }

    this.isInitializing = true;
    this.initPromise = this.doInitialize();

    try {
      await this.initPromise;
    } finally {
      this.isInitializing = false;
    }
  }

  private async doInitialize(): Promise<void> {
    try {
      // Separate dev DB so `pnpm tauri dev` never touches the installed app's data.
      const dbName = import.meta.env.DEV ? 'registro_libros_dev.db' : 'registro_libros.db';
      this.db = await Database.load(`sqlite:${dbName}`);

      await this.execute('PRAGMA foreign_keys = ON');
      await this.execute('PRAGMA journal_mode = WAL');
      await this.execute('PRAGMA synchronous = NORMAL');
      await this.execute('PRAGMA cache_size = -64000');
      await this.execute('PRAGMA temp_store = MEMORY');

      await this.execute('PRAGMA busy_timeout = 30000');

      await this.runMigrations();

      this.isInitialized = true;
    } catch {
      throw new Error('Database initialization failed');
    }
  }

  private async runMigrations(): Promise<void> {
    const currentVersion = await this.getSchemaVersion();

    const migrations = await this.loadMigrations();

    for (const migration of migrations) {
      if (migration.version > currentVersion) {
        await this.transaction(async () => {
          const statements = this.splitSQLStatements(migration.sql);
          for (const statement of statements) {
            await this.execute(statement);
          }

          await this.execute('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [
            'schema_version',
            migration.version.toString().padStart(3, '0')
          ]);
        });
      }
    }
  }

  private async loadMigrations(): Promise<Array<{ version: number; name: string; sql: string }>> {
    return getMigrations();
  }

  private async getSchemaVersion(): Promise<number> {
    try {
      const result = await this.select<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [
        'schema_version'
      ]);
      return result.length > 0 ? parseInt(result[0].value) : 0;
    } catch {
      return 0;
    }
  }

  /** Keeps BEGIN...END blocks (triggers) in one statement and ignores `;` inside strings and `--` comments. */
  private splitSQLStatements(sql: string): string[] {
    const statements: string[] = [];
    let current = '';
    let inBeginEnd = 0;
    let inString = false;
    let stringChar = '';
    let inLineComment = false;

    for (let i = 0; i < sql.length; i++) {
      const char = sql[i];
      const nextChar = sql[i + 1];

      if (!inString && char === '-' && nextChar === '-') {
        inLineComment = true;
        current += char;
        continue;
      }

      if (inLineComment && (char === '\n' || char === '\r')) {
        inLineComment = false;
        current += char;
        continue;
      }

      if (!inLineComment && (char === "'" || char === '"') && (i === 0 || sql[i - 1] !== '\\')) {
        if (!inString) {
          inString = true;
          stringChar = char;
        } else if (char === stringChar) {
          inString = false;
          stringChar = '';
        }
      }

      if (!inString && !inLineComment) {
        const restOfString = sql.substring(i);
        const prevChar = i > 0 ? sql[i - 1] : ' ';
        const isWordBoundary = /\s|;|,|\(|\)/.test(prevChar);

        if (isWordBoundary && /^BEGIN\b/i.test(restOfString)) {
          inBeginEnd++;
        } else if (isWordBoundary && /^END\b/i.test(restOfString)) {
          inBeginEnd--;
        }
      }

      current += char;

      if (char === ';' && inBeginEnd === 0 && !inString && !inLineComment) {
        const trimmed = current.trim();
        if (trimmed && trimmed !== '--') {
          statements.push(trimmed);
        }
        current = '';
      }
    }

    const trimmed = current.trim();
    if (trimmed && trimmed !== '--') {
      statements.push(trimmed);
    }

    return statements;
  }

  async execute(query: string, params: unknown[] = []): Promise<QueryResult> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return await this.db.execute(query, params);
  }

  async select<T = unknown>(query: string, params: unknown[] = []): Promise<T[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return await this.db.select(query, params);
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    const maxRetries = 5;
    let retries = 0;
    let lastError: unknown;

    while (retries < maxRetries) {
      this.transactionDepth++;

      try {
        if (this.transactionDepth === 1) {
          await this.execute('BEGIN IMMEDIATE');
        } else {
          await this.execute(`SAVEPOINT sp_${this.transactionDepth}`);
        }

        const result = await callback();

        if (this.transactionDepth === 1) {
          await this.execute('COMMIT');
        } else {
          await this.execute(`RELEASE SAVEPOINT sp_${this.transactionDepth}`);
        }

        this.transactionDepth--;
        return result;
      } catch (error: unknown) {
        await this.attemptRollback();
        this.transactionDepth = Math.max(0, this.transactionDepth - 1);

        if (errorMessage(error).includes('database is locked')) {
          lastError = error;
          retries++;
          const delay = Math.min(100 * Math.pow(2, retries), 2000);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        throw error;
      }
    }

    throw new Error(`Transaction failed after ${maxRetries} attempts: ${errorMessage(lastError)}`);
  }

  /** Best-effort: a rollback that fails because the transaction is already gone is ignored. */
  private async attemptRollback(): Promise<void> {
    if (this.transactionDepth <= 0) return;
    try {
      if (this.transactionDepth === 1) {
        await this.execute('ROLLBACK');
      } else {
        await this.execute(`ROLLBACK TO SAVEPOINT sp_${this.transactionDepth}`);
      }
    } catch (rbErr) {
      const msg = errorMessage(rbErr);
      if (!msg.includes('cannot rollback') && !msg.includes('no transaction is active')) {
        console.warn('[DB] Rollback failed:', msg);
      }
      this.transactionDepth = 0;
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
      this.isInitialized = false;
    }
  }

  async optimize(): Promise<void> {
    await this.execute('VACUUM');
    await this.execute('ANALYZE');
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const msg = (error as { message: unknown }).message;
    return typeof msg === 'string' ? msg : String(msg);
  }
  return String(error ?? '');
}
