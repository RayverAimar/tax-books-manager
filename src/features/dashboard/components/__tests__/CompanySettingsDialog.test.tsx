import { describe, it, expect, vi, beforeEach } from 'vitest';
import { invoke } from '@tauri-apps/api/core';

const useCompanyMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
const repo = {
  getApiKey: vi.fn(),
  setApiKey: vi.fn(),
  getApiKeyVerifiedAt: vi.fn(),
  markApiKeyVerified: vi.fn(),
  clearApiKeyVerified: vi.fn()
};
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getSettingsRepository: () => repo }
}));

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CompanySettingsDialog } from '../CompanySettingsDialog';
import { aCompany } from '@/test/helpers/factories';

const VERIFIED_AT = new Date(2026, 11, 3, 14, 5).toISOString();

const openApiKeyTab = async () => {
  render(<CompanySettingsDialog open onOpenChange={() => undefined} />);
  fireEvent.mouseDown(await screen.findByRole('tab', { name: /API Key SUNAT/ }), { button: 0 });
  fireEvent.click(screen.getByRole('tab', { name: /API Key SUNAT/ }));
  return screen.findByLabelText('API Key de PeruAPI.com');
};

describe('CompanySettingsDialog: API Key SUNAT', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    Object.values(repo).forEach((fn) => fn.mockReset());
    repo.getApiKey.mockResolvedValue(null);
    repo.getApiKeyVerifiedAt.mockResolvedValue(null);
    repo.setApiKey.mockResolvedValue(undefined);
    repo.markApiKeyVerified.mockResolvedValue(VERIFIED_AT);
    repo.clearApiKeyVerified.mockResolvedValue(undefined);
    useCompanyMock.mockReturnValue({ company: aCompany(), updateCompany: vi.fn() });
  });

  it('muestra la fecha de la última verificación al abrir y permite probar de nuevo', async () => {
    repo.getApiKey.mockResolvedValue('KEY');
    repo.getApiKeyVerifiedAt.mockResolvedValue(VERIFIED_AT);
    await openApiKeyTab();
    expect(await screen.findByText('Verificada el 03/12/2026 14:05')).toBeInTheDocument();

    vi.mocked(invoke).mockResolvedValueOnce({ razon_social: 'SUNAT' });
    fireEvent.click(screen.getByRole('button', { name: 'Probar de nuevo' }));
    await waitFor(() => expect(screen.getByText(/^Verificada · /)).toBeInTheDocument());
    expect(invoke).toHaveBeenCalledWith('query_ruc', { ruc: '20131312955', apiKey: 'KEY' });
    expect(repo.markApiKeyVerified).toHaveBeenCalled();
  });

  it('guarda la clave solo después de una consulta exitosa', async () => {
    vi.mocked(invoke).mockResolvedValueOnce({ razon_social: 'SUNAT' });
    fireEvent.change(await openApiKeyTab(), { target: { value: '  NEWKEY ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar API Key' }));

    expect(await screen.findByText(/^Verificada · /)).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('query_ruc', { ruc: '20131312955', apiKey: 'NEWKEY' });
    expect(repo.setApiKey).toHaveBeenCalledWith('NEWKEY');
    expect(repo.markApiKeyVerified).toHaveBeenCalled();
  });

  it.each([
    ['Error de API: Error HTTP 401: Unauthorized', /La API Key no es válida/],
    ['Error de red: error sending request for url (…?api_token=BADKEY)', /Sin conexión a internet/],
    ['Error de API: Error HTTP 500: boom', /El servicio de consulta no respondió/]
  ])('no guarda la clave si la consulta falla (%s)', async (technical, friendly) => {
    vi.mocked(invoke).mockRejectedValueOnce(technical);
    fireEvent.change(await openApiKeyTab(), { target: { value: 'BADKEY' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar API Key' }));

    expect(await screen.findByText(friendly)).toBeInTheDocument();
    expect(repo.setApiKey).not.toHaveBeenCalled();
    expect(screen.queryByText(/BADKEY|HTTP|api_token/)).not.toBeInTheDocument();
  });

  it('si probar de nuevo falla por autenticación borra la verificación guardada', async () => {
    repo.getApiKey.mockResolvedValue('KEY');
    repo.getApiKeyVerifiedAt.mockResolvedValue(VERIFIED_AT);
    await openApiKeyTab();
    await screen.findByText(/^Verificada el /);

    vi.mocked(invoke).mockRejectedValueOnce('Error de API: Error HTTP 403: Forbidden');
    fireEvent.click(screen.getByRole('button', { name: 'Probar de nuevo' }));

    expect(await screen.findByText(/La API Key no es válida/)).toBeInTheDocument();
    expect(repo.clearApiKeyVerified).toHaveBeenCalled();
  });

  it('una falla de red al probar de nuevo conserva la verificación guardada', async () => {
    repo.getApiKey.mockResolvedValue('KEY');
    repo.getApiKeyVerifiedAt.mockResolvedValue(VERIFIED_AT);
    await openApiKeyTab();
    await screen.findByText(/^Verificada el /);

    vi.mocked(invoke).mockRejectedValueOnce('Error de red: dns');
    fireEvent.click(screen.getByRole('button', { name: 'Probar de nuevo' }));

    expect(await screen.findByText(/Sin conexión/)).toBeInTheDocument();
    expect(repo.clearApiKeyVerified).not.toHaveBeenCalled();
  });
});
