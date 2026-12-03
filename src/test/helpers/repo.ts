import { DatabaseService } from '@/core/infrastructure/database/database.service';
import { mockHandler, resetMockDb } from './db';

export async function initTestDb() {
  await resetMockDb();
  // The default mock answers every SQL call, enough for migrations.
  const db = DatabaseService.getInstance();
  await db.initialize();
  // Drop the migration calls so tests only see their own.
  await resetMockDb();
  return db;
}

export function makeIdSequencer(start = 1) {
  let n = start;
  return () => n++;
}

export { mockHandler, resetMockDb };
