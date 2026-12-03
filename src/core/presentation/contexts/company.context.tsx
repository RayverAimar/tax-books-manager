import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type { Company } from '@/core/domain/entities/company.entity';
import type { CompanyRepository } from '@/core/domain/repositories';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { DatabaseService } from '@/core/infrastructure/database/database.service';
import {
  getActiveCompanyId,
  setActiveCompanyId,
  removeStorageValue,
  StorageKeys
} from '@/shared/lib/storage/local-storage';
import { resetInvoiceIdCounter } from '@/shared/lib/utils/invoice';

interface CompanyContextState {
  company: Company | null;
  companies: Company[];
  isLoading: boolean;
  error: string | null;
  switchCompany: (companyId: number) => Promise<void>;
  refreshCompanies: () => Promise<void>;
  createCompany: (ruc: string, businessName: string) => Promise<Company>;
  updateCompany: (companyId: number, businessName: string) => Promise<Company>;
}

const CompanyContext = createContext<CompanyContextState | undefined>(undefined);

interface CompanyProviderProps {
  children: React.ReactNode;
}

export const CompanyProvider: React.FC<CompanyProviderProps> = ({ children }) => {
  const [company, setCompany] = useState<Company | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [repository, setRepository] = useState<CompanyRepository | null>(null);

  useEffect(() => {
    let cancelled = false;

    const initializeDatabase = async () => {
      try {
        if (!cancelled) {
          setIsLoading(true);
          setError(null);
        }

        const db = DatabaseService.getInstance();
        await db.initialize();

        const repo = RepositoryFactory.getCompanyRepository();

        // SECURITY: skip state updates if the component unmounted
        if (cancelled) return;

        setRepository(repo);

        const allCompanies = await repo.getAll();

        // Active company comes from localStorage only (no database fallback)
        const activeCompanyIdValue = getActiveCompanyId();
        let activeCompany: Company | null = null;

        if (activeCompanyIdValue) {
          try {
            activeCompany = await repo.getById(activeCompanyIdValue);
          } catch {
            removeStorageValue(StorageKeys.ACTIVE_COMPANY_ID);
          }
        }

        if (!activeCompany) {
          if (allCompanies.length === 1) {
            activeCompany = allCompanies[0];
            setActiveCompanyId(activeCompany.id);
          } else if (allCompanies.length > 1) {
            activeCompany = null;
          } else {
            activeCompany = null;
          }
        }

        if (!cancelled) {
          setCompanies(allCompanies);
          setCompany(activeCompany);
        }
      } catch {
        if (!cancelled) {
          setError('Error al inicializar la base de datos');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    initializeDatabase();

    return () => {
      cancelled = true;
    };
  }, []);

  const switchCompany = useCallback(
    async (companyId: number) => {
      if (!repository) return;

      try {
        setError(null);
        setActiveCompanyId(companyId);
        // Any unsaved (negative) ids from the previous company are now unreachable.
        resetInvoiceIdCounter();
        const newCompany = await repository.getById(companyId);
        setCompany(newCompany);
      } catch (err) {
        setError('Error al cambiar de empresa');
        throw err;
      }
    },
    [repository]
  );

  const refreshCompanies = useCallback(async () => {
    if (!repository) return;

    try {
      setError(null);
      const allCompanies = await repository.getAll();
      setCompanies(allCompanies);
    } catch {
      setError('Error al actualizar empresas');
    }
  }, [repository]);

  const createCompany = useCallback(
    async (ruc: string, businessName: string): Promise<Company> => {
      if (!repository) {
        throw new Error('Repository not initialized');
      }

      try {
        setError(null);
        const newCompany = await repository.create({ ruc, businessName });

        await refreshCompanies();

        setCompany(newCompany);
        setActiveCompanyId(newCompany.id);

        return newCompany;
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Error al crear empresa';
        setError(errorMessage);
        throw err;
      }
    },
    [repository, refreshCompanies]
  );

  const updateCompany = useCallback(
    async (companyId: number, businessName: string): Promise<Company> => {
      if (!repository) {
        throw new Error('Repository not initialized');
      }

      try {
        setError(null);
        const updatedCompany = await repository.update(companyId, businessName);

        await refreshCompanies();

        if (company?.id === companyId) {
          setCompany(updatedCompany);
        }

        return updatedCompany;
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Error al actualizar empresa';
        setError(errorMessage);
        throw err;
      }
    },
    [repository, refreshCompanies, company]
  );

  const contextValue = useMemo(
    () => ({
      company,
      companies,
      isLoading,
      error,
      switchCompany,
      refreshCompanies,
      createCompany,
      updateCompany
    }),
    [company, companies, isLoading, error, switchCompany, refreshCompanies, createCompany, updateCompany]
  );

  return <CompanyContext.Provider value={contextValue}>{children}</CompanyContext.Provider>;
};

export const useCompany = (): CompanyContextState => {
  const context = useContext(CompanyContext);
  if (!context) {
    throw new Error('useCompany must be used within CompanyProvider');
  }
  return context;
};

export const useActiveCompany = (): Company => {
  const { company } = useCompany();
  if (!company) {
    throw new Error('No active company selected');
  }
  return company;
};

export const useHasCompany = (): boolean => {
  const { company, companies } = useCompany();
  return Boolean(company) || companies.length > 0;
};
