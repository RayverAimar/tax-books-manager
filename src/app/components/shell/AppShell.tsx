import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { removeStorageValue, StorageKeys } from '@/shared/lib/storage/local-storage';
import { CompanySettingsDialog } from '@/features/dashboard/components/CompanySettingsDialog';
import { ExportHistoryDialog } from '@/features/dashboard/components/ExportHistoryDialog';
import { AddCompanyFlow } from '@/features/onboarding/components/AddCompanyFlow';
import { ShellContext, type ShellContextValue } from '@/shared/components/shell/ShellContext';
import { Sidebar } from './Sidebar';
import { ProductTour } from '../tour/ProductTour';
import { TOURS, type TourKind, type TourStep } from '../tour/tour-steps';
import { SlidePanel } from '@/shared/components/shell/SlidePanel';
import { useBookPeriods } from '@/shared/components/shell/useBookPeriods';

const SIDEBAR_KEY = 'sidebar_open';
// The element that shows each page has finished loading, so the tour starts on a settled screen.
const TOUR_READY: Record<TourKind, string> = { home: '[data-tour="igv"]', book: '[data-tour="table"]' };
const TOUR_WAIT_MS = 3000;

function tourKindOf(pathname: string): TourKind | null {
  if (pathname === '/') return 'home';
  return pathname === '/sales' || pathname === '/purchases' ? 'book' : null;
}

/** Runs `start` once the page is loaded and no dialog is open; returns a cancel function. */
function whenSettled(kind: TourKind, start: () => void): () => void {
  const began = performance.now();
  let id = 0;
  const poll = () => {
    const ready = document.querySelector(TOUR_READY[kind]) || performance.now() - began > TOUR_WAIT_MS;
    if (ready && !document.querySelector('[role="dialog"], [role="alertdialog"]')) start();
    else id = window.setTimeout(poll, 150);
  };
  id = window.setTimeout(poll, 400);
  return () => window.clearTimeout(id);
}

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { company } = useCompany();
  const { period, selectedPeriod, loadPeriod } = usePeriod();
  const [sidebarOpen, setSidebarOpen] = useState(() => localStorage.getItem(SIDEBAR_KEY) !== 'false');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [addCompanyOpen, setAddCompanyOpen] = useState(false);
  const [activeTour, setActiveTour] = useState<TourKind | null>(null);
  const tourKind = tourKindOf(location.pathname);
  const companyId = company?.id ?? null;
  const { periods, reload } = useBookPeriods(companyId, `${period?.salesDeclared}|${period?.purchasesDeclared}`);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => {
      localStorage.setItem(SIDEBAR_KEY, String(!open));
      return !open;
    });
  }, []);

  const goToPeriod = useCallback(
    async (code: string, book?: 'sales' | 'purchases') => {
      if (!companyId) return;
      await loadPeriod(code, companyId);
      if (book) navigate(book === 'sales' ? '/sales' : '/purchases');
    },
    [companyId, loadPeriod, navigate]
  );

  // Set when a tour's last step asks the user to open another page; that page's tour picks up from there.
  const handOffRef = useRef<TourKind | null>(null);

  useEffect(() => {
    setActiveTour(null);
    if (!tourKind) return;
    const handedOff = handOffRef.current === tourKind;
    handOffRef.current = null;
    if (!handedOff && localStorage.getItem(TOURS[tourKind].storageKey)) return;
    return whenSettled(tourKind, () => setActiveTour(tourKind));
  }, [tourKind]);

  const closeTour = useCallback(() => {
    if (activeTour) localStorage.setItem(TOURS[activeTour].storageKey, '1');
    handOffRef.current = null;
    setActiveTour(null);
  }, [activeTour]);

  const onTourStep = useCallback(
    (step: TourStep) => {
      if (!activeTour) return;
      handOffRef.current = step.advanceOn === 'navigate' ? (TOURS[activeTour].next ?? null) : null;
      if (handOffRef.current) localStorage.setItem(TOURS[activeTour].storageKey, '1');
    },
    [activeTour]
  );

  const startTour = useCallback(() => {
    if (!tourKind) return;
    if (sidebarOpen) return setActiveTour(tourKind);
    // Let the sidebar finish sliding in so its steps can be measured.
    toggleSidebar();
    window.setTimeout(() => setActiveTour(tourKind), 260);
  }, [tourKind, sidebarOpen, toggleSidebar]);

  const chooseCompany = useCallback(() => {
    removeStorageValue(StorageKeys.ACTIVE_COMPANY_ID);
    window.location.reload();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const all = PeriodUtils.getAvailablePeriods();
      const index = all.findIndex((p) => p.code === selectedPeriod);
      const step = (delta: number) => {
        const next = all[index + delta];
        if (index >= 0 && next) void goToPeriod(next.code);
      };
      const actions: Record<string, () => void> = {
        '0': () => navigate('/'),
        '1': () => navigate('/sales'),
        '2': () => navigate('/purchases'),
        ',': () => setSettingsOpen(true),
        '\\': toggleSidebar,
        '[': () => step(1),
        ']': () => step(-1)
      };
      const action = e.shiftKey && e.key.toLowerCase() === 'o' ? chooseCompany : actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, toggleSidebar, goToPeriod, selectedPeriod, chooseCompany]);

  const value = useMemo<ShellContextValue>(
    () => ({
      periods,
      reloadPeriods: reload,
      sidebarOpen,
      toggleSidebar,
      openSettings: () => setSettingsOpen(true),
      openHistory: () => setHistoryOpen(true),
      startTour,
      goToPeriod
    }),
    [periods, reload, sidebarOpen, toggleSidebar, startTour, goToPeriod]
  );

  return (
    <ShellContext.Provider value={value}>
      <div className="flex h-screen min-h-0 overflow-hidden bg-background">
        <SlidePanel open={sidebarOpen} width={248}>
          <Sidebar onAddCompany={() => setAddCompanyOpen(true)} onChooseCompany={chooseCompany} />
        </SlidePanel>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Suspense fallback={null}>
            <div
              key={location.pathname}
              className="flex min-h-0 flex-1 flex-col duration-150 animate-in fade-in-0 motion-reduce:animate-none"
            >
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
      <CompanySettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} showBulkActions />
      <ExportHistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} />
      {activeTour && (
        <ProductTour key={activeTour} steps={TOURS[activeTour].steps} onClose={closeTour} onStepChange={onTourStep} />
      )}
      <Dialog open={addCompanyOpen} onOpenChange={setAddCompanyOpen}>
        <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">Agregar empresa</DialogTitle>
          <AddCompanyFlow onComplete={() => window.location.reload()} onCancel={() => setAddCompanyOpen(false)} />
        </DialogContent>
      </Dialog>
    </ShellContext.Provider>
  );
}
