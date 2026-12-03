interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

class QueryCache {
  private cache: Map<string, CacheEntry<unknown>> = new Map();
  private defaultTTL = 5 * 60 * 1000;

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  set<T>(key: string, data: T, ttl?: number): void {
    const now = Date.now();
    const usedTTL = ttl || this.defaultTTL;
    const expiresAt = now + usedTTL;

    this.cache.set(key, {
      data,
      timestamp: now,
      expiresAt
    });
  }

  has(key: string): boolean {
    return this.get(key) !== null;
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  invalidatePattern(pattern: string): void {
    const regex = new RegExp(pattern);
    const keysToDelete: string[] = [];

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    }

    if (keysToDelete.length > 0) {
      keysToDelete.forEach((key) => {
        this.cache.delete(key);
      });
    }
  }

  clear(): void {
    this.cache.clear();
  }

  invalidateCompany(companyId: number): void {
    this.invalidatePattern(`company:${companyId}`);
  }

  invalidatePeriod(companyId: number, periodCode: string): void {
    this.invalidatePattern(`company:${companyId}.*period:${periodCode}`);
  }

  invalidateYear(companyId: number, year: number): void {
    this.invalidatePattern(`company:${companyId}.*year:${year}`);
  }

  invalidateSales(companyId: number): void {
    this.invalidatePattern(`sales.*company:${companyId}`);
  }

  invalidatePurchases(companyId: number): void {
    this.invalidatePattern(`purchases.*company:${companyId}`);
  }

  getStats() {
    let expired = 0;
    const now = Date.now();

    for (const entry of this.cache.values()) {
      if (now > entry.expiresAt) {
        expired++;
      }
    }

    return {
      size: this.cache.size,
      active: this.cache.size - expired,
      expired
    };
  }

  cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach((key) => this.cache.delete(key));
  }
}

export const queryCache = new QueryCache();

const CLEANUP_INTERVAL_MS = 2 * 60 * 1000;
let cleanupIntervalId: ReturnType<typeof setInterval> | null = null;

// Idempotent: calling twice does not start two intervals.
export function startQueryCacheCleanup(intervalMs: number = CLEANUP_INTERVAL_MS): void {
  if (cleanupIntervalId !== null) return;
  cleanupIntervalId = setInterval(() => queryCache.cleanup(), intervalMs);
}

export function stopQueryCacheCleanup(): void {
  if (cleanupIntervalId !== null) {
    clearInterval(cleanupIntervalId);
    cleanupIntervalId = null;
  }
}

// Auto-start in the app runtime, but never inside tests (vitest sets NODE_ENV=test by default).
if (typeof process === 'undefined' || process.env?.NODE_ENV !== 'test') {
  startQueryCacheCleanup();
}

export function getCacheKey(prefix: string, params: Record<string, string | number>): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map((key) => `${key}:${params[key]}`)
    .join('|');

  return `${prefix}|${sortedParams}`;
}

export async function cachedQuery<T>(key: string, queryFn: () => Promise<T>, ttl?: number): Promise<T> {
  const cached = queryCache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  const result = await queryFn();
  queryCache.set(key, result, ttl);

  return result;
}
