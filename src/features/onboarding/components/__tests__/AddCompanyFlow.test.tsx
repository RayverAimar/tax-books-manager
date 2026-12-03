import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));
const useCompanyMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
const repo = {
  getApiKey: vi.fn(),
  setApiKey: vi.fn(),
  markApiKeyVerified: vi.fn(),
  clearApiKeyVerified: vi.fn()
};
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getSettingsRepository: () => repo }
}));

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { AddCompanyFlow } from '../AddCompanyFlow';

describe('AddCompanyFlow', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    Object.values(repo).forEach((fn) => fn.mockReset());
    repo.setApiKey.mockResolvedValue(undefined);
    repo.markApiKeyVerified.mockResolvedValue(new Date().toISOString());
    repo.clearApiKeyVerified.mockResolvedValue(undefined);
    useCompanyMock.mockReturnValue({ createCompany: vi.fn() });
  });

  it('sin API Key empieza por el paso de API Key y permite omitirlo', async () => {
    repo.getApiKey.mockResolvedValue(null);
    render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
    expect(await screen.findByText(/API Key de SUNAT/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Omitir'));
    expect(await screen.findByText('Registra tu Empresa')).toBeInTheDocument();
  });

  it('con API Key muestra el RUC y consulta la razón social', async () => {
    repo.getApiKey.mockResolvedValue('key');
    vi.mocked(invoke).mockResolvedValue({ razon_social: 'ACME SAC' });
    render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
    fireEvent.change(await screen.findByPlaceholderText('12345678901'), { target: { value: '20100070970' } });
    fireEvent.click(screen.getByRole('button', { name: /Buscar razón social/ }));
    await waitFor(() => expect(screen.getByDisplayValue('ACME SAC')).toBeInTheDocument());
  });

  it('un fallo de la consulta se muestra bajo el campo', async () => {
    repo.getApiKey.mockResolvedValue('key');
    vi.mocked(invoke).mockRejectedValue('Error de API: Error HTTP 500: boom');
    render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
    fireEvent.change(await screen.findByPlaceholderText('12345678901'), { target: { value: '20100070970' } });
    fireEvent.click(screen.getByRole('button', { name: /Buscar razón social/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /El servicio de consulta no respondió.*razón social manualmente/
    );
  });

  it('un RUC duplicado se muestra bajo el campo', async () => {
    repo.getApiKey.mockResolvedValue('key');
    useCompanyMock.mockReturnValue({ createCompany: vi.fn().mockRejectedValue(new Error('UNIQUE constraint failed')) });
    render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
    fireEvent.change(await screen.findByPlaceholderText('12345678901'), { target: { value: '20100070970' } });
    fireEvent.change(screen.getByPlaceholderText(/Nombre/), { target: { value: 'ACME SAC' } });
    fireEvent.click(screen.getByText('Registrar Empresa'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Este RUC ya está registrado en el sistema');
  });

  describe('paso de API Key', () => {
    const typeKey = async (value: string) => {
      repo.getApiKey.mockResolvedValue(null);
      render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
      fireEvent.change(await screen.findByLabelText('API Key de PeruAPI.com'), { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Verificar y Continuar' }));
    };

    it('verifica la clave con una consulta real, la guarda y pasa a la empresa', async () => {
      vi.mocked(invoke).mockResolvedValueOnce({ razon_social: 'SUNAT' });
      await typeKey(' KEY ');
      expect(await screen.findByText(/^Verificada · /)).toBeInTheDocument();
      expect(invoke).toHaveBeenCalledWith('query_ruc', { ruc: '20131312955', apiKey: 'KEY' });
      expect(repo.setApiKey).toHaveBeenCalledWith('KEY');
      expect(await screen.findByText('Registra tu Empresa')).toBeInTheDocument();
    });

    it('una clave inválida no se guarda, se explica en el paso y no avanza', async () => {
      vi.mocked(invoke).mockRejectedValueOnce('Error de API: Error HTTP 401: Unauthorized');
      await typeKey('BADKEY');
      expect(await screen.findByText(/La API Key no es válida/)).toBeInTheDocument();
      expect(repo.setApiKey).not.toHaveBeenCalled();
      expect(screen.queryByText('Registra tu Empresa')).not.toBeInTheDocument();
      expect(screen.queryByText(/BADKEY|401/)).not.toBeInTheDocument();
    });

    it('un error de autenticación al buscar el RUC borra la verificación', async () => {
      repo.getApiKey.mockResolvedValue('KEY');
      vi.mocked(invoke).mockRejectedValue('Error de API: Error HTTP 401: Unauthorized');
      render(<AddCompanyFlow onComplete={() => undefined} onCancel={() => undefined} />);
      fireEvent.change(await screen.findByPlaceholderText('12345678901'), { target: { value: '20100070970' } });
      fireEvent.click(screen.getByRole('button', { name: /Buscar razón social/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/La API Key no es válida/);
      expect(repo.clearApiKeyVerified).toHaveBeenCalled();
    });
  });
});
