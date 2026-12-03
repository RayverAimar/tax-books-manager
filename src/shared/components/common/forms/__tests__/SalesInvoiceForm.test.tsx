import { describe, it, expect, vi } from 'vitest';

const useCompanyMock = vi.fn();
const usePeriodMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({
  useCompany: () => useCompanyMock()
}));
vi.mock('@/core/presentation/contexts/period.context', () => ({
  usePeriod: () => usePeriodMock()
}));
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: {
    getSettingsRepository: () => ({ getApiKey: vi.fn().mockResolvedValue(null) })
  }
}));

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SalesInvoiceForm } from '../SalesInvoiceForm';
import { aCompany } from '@/test/helpers/factories';

describe('SalesInvoiceForm', () => {
  it('renderiza el formulario con campos clave', () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    usePeriodMock.mockReturnValue({ selectedPeriod: '202501' });
    render(<SalesInvoiceForm onSubmit={() => undefined} />);
    expect(screen.getAllByText(/RUC/i).length).toBeGreaterThan(0);
  });

  it('renderiza con defaults parciales', () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    usePeriodMock.mockReturnValue({ selectedPeriod: '202501' });
    render(<SalesInvoiceForm onSubmit={() => undefined} defaultValues={{ ruc: '12345678901' }} />);
    expect(screen.getByDisplayValue('12345678901')).toBeInTheDocument();
  });

  it('calcula base e IGV y envía los datos al guardar', async () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    usePeriodMock.mockReturnValue({ selectedPeriod: '202501' });
    const onSubmit = vi.fn();
    render(<SalesInvoiceForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Número del Comprobante/), { target: { value: '00000007' } });
    fireEvent.change(screen.getByLabelText(/Número de Documento/), { target: { value: '20100070970' } });
    fireEvent.change(screen.getByLabelText(/Razón Social/, { selector: '#customerName' }), {
      target: { value: 'CLIENTE SAC' }
    });
    fireEvent.change(screen.getByLabelText(/Total Comprobante de Pago/), { target: { value: '100' } });
    await waitFor(() => expect(screen.getByLabelText('Base Imponible Gravada')).toHaveValue('84.75'));
    expect(screen.getByLabelText('Monto IGV')).toHaveValue('15.25');
    // jsdom flags step mismatch on decimal steps, so submit the form directly
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar Registro' }).closest('form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      voucherNumber: '00000007',
      totalAmount: '100',
      taxableBase: '84.75'
    });
  });
});
