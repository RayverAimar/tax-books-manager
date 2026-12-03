/**
 * localStorage only, with no database fallback: active_company_id and selected_period
 * are UI preferences, not critical data.
 */

export const StorageKeys = {
  ACTIVE_COMPANY_ID: 'active_company_id',
  SELECTED_PERIOD: 'selected_period'
} as const;

type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

export function getStorageValue(key: StorageKey): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setStorageValue(key: StorageKey, value: string): void {
  localStorage.setItem(key, value);
}

export function removeStorageValue(key: StorageKey): void {
  localStorage.removeItem(key);
}

/** Current period is the previous month: November 2025 → 202510, January 2026 → 202512. */
export function getCurrentPeriod(): string {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();

  if (month === 0) {
    year -= 1;
    month = 11;
  } else {
    month -= 1;
  }

  const monthStr = String(month + 1).padStart(2, '0');
  return `${year}${monthStr}`;
}

export function getActiveCompanyId(): number | null {
  const value = getStorageValue(StorageKeys.ACTIVE_COMPANY_ID);
  return value ? parseInt(value, 10) : null;
}

export function setActiveCompanyId(companyId: number): void {
  setStorageValue(StorageKeys.ACTIVE_COMPANY_ID, companyId.toString());
}

export function getSelectedPeriod(): string {
  const value = getStorageValue(StorageKeys.SELECTED_PERIOD);
  if (value) {
    return value;
  }

  const currentPeriod = getCurrentPeriod();
  return currentPeriod;
}

export function setSelectedPeriod(periodCode: string): void {
  setStorageValue(StorageKeys.SELECTED_PERIOD, periodCode);
}

export function clearAppStorage(): void {
  removeStorageValue(StorageKeys.ACTIVE_COMPANY_ID);
  removeStorageValue(StorageKeys.SELECTED_PERIOD);
}
