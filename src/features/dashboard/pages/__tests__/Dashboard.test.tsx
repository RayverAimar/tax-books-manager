import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const navigate = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light', setTheme: vi.fn() }) }));
vi.mock('echarts-for-react', () => ({ default: () => <div /> }));
vi.mock('@/shared/components/shell/PeriodStepper', () => ({ PeriodStepper: () => <div data-testid="stepper" /> }));

const useCompanyMock = vi.fn();
const usePeriodMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
vi.mock('@/core/presentation/contexts/period.context', () => ({ usePeriod: () => usePeriodMock() }));

const goToPeriod = vi.fn();
const openHistory = vi.fn();
const shell = {
  periods: {
    sales: [
      { code: '202501', label: 'Enero 2025', year: 2025, month: 1, hasData: true, recordCount: 3, declared: true }
    ],
    purchases: []
  },
  sidebarOpen: true,
  toggleSidebar: vi.fn(),
  openHistory,
  goToPeriod
};
vi.mock('@/shared/components/shell/ShellContext', () => ({ useShell: () => shell }));

const summary = (totalAmount: number, vatTotal: number) => ({
  totalAmount,
  vatTotal,
  recordCount: 3,
  maxTransaction: 50,
  taxableBaseTotal: 0
});
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: {
    getAnalyticsRepository: () => ({
      getPeriodSummary: vi.fn((_company: number, _period: string, type: string) =>
        Promise.resolve(type === 'sales' ? summary(1000, 180) : summary(400, 72))
      ),
      getMonthlyTrend: vi.fn().mockResolvedValue([])
    })
  }
}));

import { Dashboard } from '../Dashboard';
import { aCompany } from '@/test/helpers/factories';

describe('Dashboard', () => {
  beforeEach(() => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
  });

  it('con periodo muestra el IGV por pagar como débito menos crédito', async () => {
    usePeriodMock.mockReturnValue({ selectedPeriod: '202501' });
    render(<Dashboard />);
    expect(screen.getByText('IGV por pagar · Enero 2025')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('S/ 108.00')).toBeInTheDocument());
    expect(screen.getByText('S/ 600.00')).toBeInTheDocument();
    expect(screen.getByText('Resumen Financiero')).toBeInTheDocument();
  });

  it('sin periodo pide elegir uno', () => {
    usePeriodMock.mockReturnValue({ selectedPeriod: null });
    render(<Dashboard />);
    expect(screen.getByText('Elige un periodo')).toBeInTheDocument();
    expect(screen.getByText('Sin periodo seleccionado')).toBeInTheDocument();
  });
});
