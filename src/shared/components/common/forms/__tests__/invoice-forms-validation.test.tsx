import { describe, it, expect, vi, beforeEach } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { defaultIssueDate } from '../form-layout';

const useCompanyMock = vi.fn();
const usePeriodMock = vi.fn();
const settingsRepo = {
  getApiKey: vi.fn(),
  clearApiKeyVerified: vi.fn()
};
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
vi.mock('@/core/presentation/contexts/period.context', () => ({ usePeriod: () => usePeriodMock() }));
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getSettingsRepository: () => settingsRepo }
}));

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SalesInvoiceForm } from '../SalesInvoiceForm';
import { PurchaseInvoiceForm } from '../PurchaseInvoiceForm';
import { aCompany } from '@/test/helpers/factories';

const forms = [
  { label: 'Nueva venta', Form: SalesInvoiceForm, doc: /Número de Documento/, name: '#customerName' },
  { label: 'Nueva compra', Form: PurchaseInvoiceForm, doc: /Número de Documento/, name: '#supplierName' }
] as const;

describe.each(forms)('$label: errores de validación', ({ Form, doc, name }) => {
  const nameInput = () => screen.getByLabelText(/Razón Social|Apellidos y Nombres/, { selector: name });
  const submit = () => fireEvent.submit(screen.getByRole('button', { name: 'Guardar Registro' }).closest('form')!);

  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    settingsRepo.getApiKey.mockResolvedValue('KEY');
    settingsRepo.clearApiKeyVerified.mockReset().mockResolvedValue(undefined);
    useCompanyMock.mockReturnValue({ company: aCompany() });
    usePeriodMock.mockReturnValue({ selectedPeriod: '202501' });
    render(<Form onSubmit={() => undefined} />);
  });

  it('al guardar vacío muestra los errores del documento y la razón social', async () => {
    submit();
    expect(await screen.findByText('Documento requerido')).toBeInTheDocument();
    expect(screen.getByText(/Razón Social requerida|Nombre\/Razón Social requerido/)).toBeInTheDocument();
  });

  it('la búsqueda que completa la razón social limpia sus errores y los del documento', async () => {
    submit();
    await screen.findByText('Documento requerido');
    vi.mocked(invoke).mockResolvedValueOnce({ razon_social: 'ACME SAC' });

    fireEvent.change(screen.getByLabelText(doc), { target: { value: '20131312955' } });
    fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));

    await waitFor(() => expect(nameInput()).toHaveValue('ACME SAC'));
    await waitFor(() => {
      expect(screen.queryByText('Documento requerido')).not.toBeInTheDocument();
      expect(screen.queryByText(/Razón Social requerida|Nombre\/Razón Social requerido/)).not.toBeInTheDocument();
    });
  });

  it('escribir un valor válido limpia el error del campo tras perder el foco una vez', async () => {
    const input = screen.getByLabelText(doc);
    fireEvent.blur(input);
    expect(await screen.findByText('Documento requerido')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '20131312955' } });
    await waitFor(() => expect(screen.queryByText('Documento requerido')).not.toBeInTheDocument());
  });

  it('cambiar el tipo de documento no deja errores viejos', async () => {
    submit();
    await screen.findByText('Documento requerido');
    fireEvent.click(screen.getByRole('combobox', { name: /Tipo de Documento/ }));
    fireEvent.click(await screen.findByRole('option', { name: '1 - DNI' }));
    await waitFor(() => expect(screen.queryByText('Documento requerido')).not.toBeInTheDocument());
  });

  it('elegir la fecha de emisión limpia "Fecha requerida"', async () => {
    const [issueDate] = screen.getAllByPlaceholderText('dd/mm/yyyy');
    fireEvent.change(issueDate, { target: { value: '' } });
    submit();
    expect(await screen.findByText('Fecha requerida')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button').filter((b) => b.querySelector('.lucide-calendar'))[0]);
    fireEvent.click(
      (await screen.findAllByRole('gridcell')).find((c) => c.querySelector('button'))!.querySelector('button')!
    );
    await waitFor(() => expect(screen.queryByText('Fecha requerida')).not.toBeInTheDocument());
  });

  it('un error de autenticación en la búsqueda muestra un mensaje claro y borra la verificación', async () => {
    fireEvent.change(screen.getByLabelText(doc), { target: { value: '20131312955' } });
    vi.mocked(invoke).mockRejectedValueOnce('Error de API: Error HTTP 401: Unauthorized');
    fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));
    expect(await screen.findByText(/La API Key no es válida/)).toBeInTheDocument();
    expect(settingsRepo.clearApiKeyVerified).toHaveBeenCalled();
    expect(screen.queryByText(/401/)).not.toBeInTheDocument();
  });

  it('un error de red no borra la verificación y no muestra el texto técnico', async () => {
    fireEvent.change(screen.getByLabelText(doc), { target: { value: '20131312955' } });
    vi.mocked(invoke).mockRejectedValueOnce('Error de red: url ?api_token=KEY');
    fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));
    expect(await screen.findByText(/Sin conexión/)).toBeInTheDocument();
    expect(settingsRepo.clearApiKeyVerified).not.toHaveBeenCalled();
    expect(screen.queryByText(/KEY/)).not.toBeInTheDocument();
  });
});

describe('defaultIssueDate', () => {
  const today = new Date(2026, 11, 3);

  it('usa hoy cuando el periodo es el mes actual', () => {
    expect(defaultIssueDate('202612', today)).toBe('2026-12-03');
  });

  it('usa el último día de un periodo anterior para no quedar fuera de él', () => {
    expect(defaultIssueDate('202502', today)).toBe('2025-02-28');
    expect(defaultIssueDate('202510', today)).toBe('2025-10-31');
  });

  it('usa hoy si no hay periodo', () => {
    expect(defaultIssueDate(null, today)).toBe('2026-12-03');
  });
});
