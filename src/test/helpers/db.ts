import { vi } from 'vitest';

type WriteResult = { lastInsertId?: number; rowsAffected?: number };
type Row = Record<string, unknown>;
type QueryHandler = (sql: string, params: unknown[]) => Row[] | WriteResult;

interface MockState {
  handler?: QueryHandler;
  queuedSelects: Row[][];
  queuedWrites: WriteResult[];
  executeCalls: Array<{ sql: string; params: unknown[] }>;
  selectCalls: Array<{ sql: string; params: unknown[] }>;
}

const state: MockState = {
  queuedSelects: [],
  queuedWrites: [],
  executeCalls: [],
  selectCalls: []
};

function reset() {
  state.handler = undefined;
  state.queuedSelects = [];
  state.queuedWrites = [];
  state.executeCalls = [];
  state.selectCalls = [];
}

export async function resetMockDb() {
  reset();
  // Import so `Database.load()` returns the same mock instance.
  await import('@tauri-apps/plugin-sql');
}

// An array return is treated as SELECT rows, an object as a write result.
export function mockHandler(fn: QueryHandler) {
  state.handler = fn;
}

export function queueMockRows(rows: Row[]) {
  state.queuedSelects.push(rows);
}

export function queueMockWrite(result: WriteResult) {
  state.queuedWrites.push(result);
}

export function getExecuteCalls() {
  return state.executeCalls;
}

export function getSelectCalls() {
  return state.selectCalls;
}

export const __dbMockInternals = {
  onSelect(sql: string, params: unknown[]): Row[] {
    state.selectCalls.push({ sql, params });
    if (state.handler) {
      const out = state.handler(sql, params);
      return Array.isArray(out) ? out : [];
    }
    return state.queuedSelects.shift() ?? [];
  },
  onExecute(sql: string, params: unknown[]): WriteResult {
    state.executeCalls.push({ sql, params });
    if (state.handler) {
      const out = state.handler(sql, params);
      return Array.isArray(out) ? { lastInsertId: 0, rowsAffected: 0 } : out;
    }
    return state.queuedWrites.shift() ?? { lastInsertId: 0, rowsAffected: 1 };
  }
};

export function installDbMock() {
  vi.doMock('@tauri-apps/plugin-sql', () => ({
    default: {
      load: vi.fn(async () => ({
        execute: vi.fn(async (sql: string, params: unknown[] = []) => __dbMockInternals.onExecute(sql, params)),
        select: vi.fn(async (sql: string, params: unknown[] = []) => __dbMockInternals.onSelect(sql, params)),
        close: vi.fn(async () => true)
      }))
    }
  }));
}
