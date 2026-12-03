import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { getSelectedPeriod, setSelectedPeriod as saveSelectedPeriod } from '@/shared/lib/storage/local-storage';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { resetInvoiceIdCounter } from '@/shared/lib/utils/invoice';
import type { InvoiceType } from '@/shared/types/invoice.types';
import type { SireCheck } from '@/core/domain/entities/period.entity';

interface PeriodData {
  code: string;
  salesDeclared: boolean;
  purchasesDeclared: boolean;
  salesSireCheck?: SireCheck | null;
  purchasesSireCheck?: SireCheck | null;
}

interface PeriodContextData {
  period: PeriodData | null;

  selectedPeriod: string | null;

  loadPeriod: (periodCode: string, companyId: number) => Promise<void>;

  toggleDeclared: (companyId: number, type: InvoiceType) => Promise<void>;

  setSireCheck: (type: InvoiceType, check: SireCheck) => void;

  clearPeriod: () => void;
}

const PeriodContext = createContext<PeriodContextData | undefined>(undefined);

export const usePeriod = () => {
  const context = useContext(PeriodContext);
  if (!context) {
    throw new Error('usePeriod must be used within a PeriodProvider');
  }
  return context;
};

interface PeriodProviderProps {
  children: ReactNode;
}

export const PeriodProvider: React.FC<PeriodProviderProps> = ({ children }) => {
  const [period, setPeriod] = useState<PeriodData | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedPeriodCode = getSelectedPeriod();
      if (savedPeriodCode) {
        // Declared flags load when the user clicks "Buscar" in the Dashboard
        setPeriod({
          code: savedPeriodCode,
          salesDeclared: false,
          purchasesDeclared: false
        });
      }
    } catch {
      // Unreadable storage: start with no period selected.
    } finally {
      setIsLoaded(true);
    }
  }, []);

  const loadPeriod = useCallback(async (periodCode: string, companyId: number): Promise<void> => {
    // Drop any unsaved (negative) ids from the previous period.
    resetInvoiceIdCounter();
    try {
      const periodRepo = RepositoryFactory.getPeriodRepository();

      const salesPeriods = await periodRepo.getAvailablePeriods(companyId, 'sales');
      const salesPeriod = salesPeriods.find((p) => p.code === periodCode);

      const purchasesPeriods = await periodRepo.getAvailablePeriods(companyId, 'purchases');
      const purchasesPeriod = purchasesPeriods.find((p) => p.code === periodCode);

      const periodData: PeriodData = {
        code: periodCode,
        salesDeclared: salesPeriod?.declared || false,
        purchasesDeclared: purchasesPeriod?.declared || false,
        salesSireCheck: salesPeriod?.sireCheck ?? null,
        purchasesSireCheck: purchasesPeriod?.sireCheck ?? null
      };

      setPeriod(periodData);
      saveSelectedPeriod(periodCode);
    } catch (error) {
      console.error('Error loading period:', error);
      setPeriod({
        code: periodCode,
        salesDeclared: false,
        purchasesDeclared: false
      });
      saveSelectedPeriod(periodCode);
    }
  }, []);

  const toggleDeclared = useCallback(
    async (companyId: number, type: InvoiceType): Promise<void> => {
      if (!period) return;

      const currentDeclared = type === 'sales' ? period.salesDeclared : period.purchasesDeclared;
      const newDeclared = !currentDeclared;

      const sireKey = type === 'sales' ? 'salesSireCheck' : 'purchasesSireCheck';
      setPeriod({
        ...period,
        salesDeclared: type === 'sales' ? newDeclared : period.salesDeclared,
        purchasesDeclared: type === 'purchases' ? newDeclared : period.purchasesDeclared,
        ...(newDeclared ? {} : { [sireKey]: null })
      });

      try {
        const periodRepo = RepositoryFactory.getPeriodRepository();
        await periodRepo.setDeclared(companyId, period.code, type, newDeclared);
      } catch (error) {
        console.error('Error toggling declared status:', error);
        setPeriod(period);
        throw error;
      }
    },
    [period]
  );

  const setSireCheck = useCallback((type: InvoiceType, check: SireCheck) => {
    setPeriod((current) =>
      current ? { ...current, [type === 'sales' ? 'salesSireCheck' : 'purchasesSireCheck']: check } : current
    );
  }, []);

  const clearPeriod = useCallback(() => {
    setPeriod(null);
  }, []);

  if (!isLoaded) {
    return null;
  }

  return (
    <PeriodContext.Provider
      value={{
        period,
        selectedPeriod: period?.code || null,
        loadPeriod,
        toggleDeclared,
        setSireCheck,
        clearPeriod
      }}
    >
      {children}
    </PeriodContext.Provider>
  );
};
