import { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from 'next-themes';
import { Toaster } from '@/shared/components/ui/sonner';
import { ErrorBoundary } from '@/shared/components/common/ErrorBoundary';
import { CompanyProvider } from '@/core/presentation/contexts/company.context';
import { PeriodProvider } from '@/core/presentation/contexts/period.context';
import { DatabaseService } from '@/core/infrastructure/database/database.service';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { getActiveCompanyId } from '@/shared/lib/storage/local-storage';
import { UpdateChecker } from './components/UpdateChecker';
import { AppShell } from './components/shell/AppShell';

const Dashboard = lazy(() => import('@/features/dashboard/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Sales = lazy(() => import('@/features/sales/pages/Sales').then((m) => ({ default: m.Sales })));
const Purchases = lazy(() => import('@/features/purchases/pages/Purchases').then((m) => ({ default: m.Purchases })));
const OnboardingFlow = lazy(() =>
  import('@/features/onboarding/pages/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow }))
);
const CompanySelectionPage = lazy(() =>
  import('@/features/onboarding/pages/CompanySelectionPage').then((m) => ({ default: m.CompanySelectionPage }))
);

const ScreenSpinner = ({ label }: { label: string }) => (
  <div className="flex h-screen items-center justify-center bg-sidebar">
    <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
      <p>{label}</p>
    </div>
  </div>
);

export function App() {
  const [isInitializing, setIsInitializing] = useState(true);
  const [appState, setAppState] = useState<'onboarding' | 'company-selection' | 'app'>('onboarding');

  const initializeApp = async () => {
    try {
      const db = DatabaseService.getInstance();
      await db.initialize();

      const companyRepo = RepositoryFactory.getCompanyRepository();
      const hasCompany = await companyRepo.hasAnyCompany();

      if (!hasCompany) {
        setAppState('onboarding');
      } else {
        const activeCompanyId = getActiveCompanyId();

        if (!activeCompanyId) {
          setAppState('company-selection');
        } else {
          setAppState('app');
        }
      }
    } catch {
      setAppState('onboarding');
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    initializeApp();
  }, []);

  if (isInitializing) {
    return <ScreenSpinner label="Inicializando..." />;
  }

  return (
    <ErrorBoundary>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <CompanyProvider>
          <PeriodProvider>
            <BrowserRouter>
              <Suspense fallback={<ScreenSpinner label="Cargando..." />}>
                <Routes>
                  {appState === 'onboarding' && (
                    <>
                      <Route
                        path="/"
                        element={
                          <OnboardingFlow
                            onComplete={() => {
                              window.location.reload();
                            }}
                          />
                        }
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                  )}

                  {appState === 'company-selection' && (
                    <>
                      <Route path="/" element={<CompanySelectionPage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                  )}

                  {appState === 'app' && (
                    <>
                      <Route element={<AppShell />}>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/sales" element={<Sales />} />
                        <Route path="/purchases" element={<Purchases />} />
                      </Route>
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                  )}
                </Routes>
              </Suspense>
              <Toaster />
              <UpdateChecker />
            </BrowserRouter>
          </PeriodProvider>
        </CompanyProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
