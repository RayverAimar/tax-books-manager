import { useSyncExternalStore } from 'react';

export interface ViewportRange {
  first: number;
  last: number;
}

/**
 * Visible table rows. Lives outside React state so the status bar updates on scroll
 * without repainting the page or the table.
 */
export function createViewportStore() {
  let range: ViewportRange = { first: 0, last: -1 };
  const listeners = new Set<() => void>();
  return {
    get: () => range,
    set(first: number, last: number) {
      if (first === range.first && last === range.last) return;
      range = { first, last };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export type ViewportStore = ReturnType<typeof createViewportStore>;

export function useViewportRange(store: ViewportStore): ViewportRange {
  return useSyncExternalStore(store.subscribe, store.get);
}
