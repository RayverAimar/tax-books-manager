import { describe, it, expect, vi } from 'vitest';

const useCompanyMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
vi.mock('@/features/onboarding/components/AddCompanyFlow', () => ({
  AddCompanyFlow: () => <div data-testid="add-flow" />
}));

import { render, screen, fireEvent } from '@testing-library/react';
import { CompanySelectionPage } from '../CompanySelectionPage';
import { aCompany } from '@/test/helpers/factories';

describe('CompanySelectionPage', () => {
  it('isLoading muestra loader', () => {
    useCompanyMock.mockReturnValue({ companies: [], isLoading: true });
    render(<CompanySelectionPage />);
    expect(screen.getByText(/Cargando empresas/)).toBeInTheDocument();
  });

  it('lista empresas con RUC visible', () => {
    useCompanyMock.mockReturnValue({
      companies: [aCompany({ id: 1, businessName: 'A SAC', ruc: '20100070970' })],
      isLoading: false
    });
    render(<CompanySelectionPage />);
    expect(screen.getByText('A SAC')).toBeInTheDocument();
    expect(screen.getByText(/20100070970/)).toBeInTheDocument();
  });

  it('fila Agregar empresa abre el flow', () => {
    useCompanyMock.mockReturnValue({ companies: [], isLoading: false });
    render(<CompanySelectionPage />);
    fireEvent.click(screen.getByText('Agregar empresa…'));
    expect(screen.getByTestId('add-flow')).toBeInTheDocument();
  });

  it('muestra las iniciales de la empresa', () => {
    useCompanyMock.mockReturnValue({
      companies: [aCompany({ id: 1, businessName: 'Distribuidora Andina SAC', ruc: '20100070970' })],
      isLoading: false
    });
    render(<CompanySelectionPage />);
    expect(screen.getByText('DA')).toBeInTheDocument();
  });
});
