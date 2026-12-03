import { createContext, useContext } from 'react';
import type { BookPeriods } from './useBookPeriods';

export interface ShellContextValue {
  periods: BookPeriods;
  reloadPeriods: () => Promise<void>;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  openSettings: () => void;
  openHistory: () => void;
  startTour: () => void;
  goToPeriod: (code: string, book?: 'sales' | 'purchases') => Promise<void>;
}

export const ShellContext = createContext<ShellContextValue | null>(null);

export function useShell(): ShellContextValue {
  const value = useContext(ShellContext);
  if (!value) throw new Error('useShell must be used within AppShell');
  return value;
}
