import { useCallback, useEffect, useState } from 'react';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import type { AvailablePeriod } from '@/core/domain/entities/period.entity';
import { useDataChangeListener } from '@/shared/lib/events/data-events';

export interface BookPeriods {
  sales: AvailablePeriod[];
  purchases: AvailablePeriod[];
}

const EMPTY: BookPeriods = { sales: [], purchases: [] };

export function useBookPeriods(companyId: number | null, refreshKey: unknown) {
  const [periods, setPeriods] = useState<BookPeriods>(EMPTY);

  const reload = useCallback(async () => {
    if (!companyId) {
      setPeriods(EMPTY);
      return;
    }
    const repo = RepositoryFactory.getPeriodRepository();
    const [sales, purchases] = await Promise.all([
      repo.getAvailablePeriods(companyId, 'sales'),
      repo.getAvailablePeriods(companyId, 'purchases')
    ]);
    setPeriods({ sales, purchases });
  }, [companyId]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  useDataChangeListener(() => void reload(), [reload]);

  return { periods, reload };
}
