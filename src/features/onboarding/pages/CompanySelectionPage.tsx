import React, { useState } from 'react';
import { ChevronRight, Loader2, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { AddCompanyFlow } from '../components/AddCompanyFlow';
import { AppMark } from '../components/AppMark';
import { setActiveCompanyId } from '@/shared/lib/storage/local-storage';
import type { Company } from '@/core/domain/entities/company.entity';

const ROW_CLASS =
  'flex w-full items-center gap-3 rounded-ctl px-2.5 py-2 text-left transition-colors hover:bg-accent ' +
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40';

const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const Window: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex h-screen items-center justify-center bg-sidebar p-6">
    <div
      className={
        'flex h-[min(480px,100%)] w-[min(820px,100%)] overflow-hidden rounded-sheet border border-border ' +
        'bg-popover shadow-float'
      }
    >
      <aside className="flex w-[260px] shrink-0 flex-col items-center justify-center gap-1 px-6 text-center">
        <AppMark className="mb-4 h-20 w-20" />
        <h1 className="text-base font-semibold leading-snug">Registro de Libros Electrónicos</h1>
        <p className="text-xs text-muted-foreground">Datos guardados solo en este equipo</p>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col border-l border-border bg-sidebar">
        <header className="px-4 pb-2 pt-4">
          <h2 className="text-sm font-semibold">Selecciona una Empresa</h2>
          <p className="text-xs text-muted-foreground">Elige una empresa para acceder al sistema o crea una nueva</p>
        </header>
        {children}
      </main>
    </div>
  </div>
);

export const CompanySelectionPage: React.FC = () => {
  const { companies, isLoading } = useCompany();
  const [showAddCompany, setShowAddCompany] = useState(false);

  const handleSelectCompany = (company: Company) => {
    setActiveCompanyId(company.id);
    window.location.reload();
  };

  const handleAddCompanyComplete = () => {
    setShowAddCompany(false);
    window.location.reload();
  };

  if (isLoading) {
    return (
      <Window>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p>Cargando empresas...</p>
        </div>
      </Window>
    );
  }

  return (
    <>
      <Window>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 py-1">
          {companies.map((company) => (
            <li key={company.id}>
              <button type="button" className={ROW_CLASS} onClick={() => handleSelectCompany(company)}>
                <span
                  className={
                    'flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-ctl bg-control ' +
                    'text-xs font-semibold text-muted-foreground shadow-control'
                  }
                >
                  {getInitials(company.businessName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{company.businessName}</span>
                  <span className="block text-xs text-muted-foreground">RUC: {company.ruc}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" className={`${ROW_CLASS} text-primary`} onClick={() => setShowAddCompany(true)}>
              <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center">
                <Plus className="h-4 w-4" />
              </span>
              <span className="text-sm">Agregar empresa…</span>
            </button>
          </li>
        </ul>
        <footer className="border-t border-rule px-4 py-2 text-xs text-muted-foreground">
          Haz clic o presiona ↵ para abrir · las empresas comparten la API Key de SUNAT
        </footer>
      </Window>

      <Dialog open={showAddCompany} onOpenChange={setShowAddCompany}>
        <DialogContent className="max-w-[460px] gap-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">Agregar empresa</DialogTitle>
          <AddCompanyFlow onComplete={handleAddCompanyComplete} onCancel={() => setShowAddCompany(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
};
