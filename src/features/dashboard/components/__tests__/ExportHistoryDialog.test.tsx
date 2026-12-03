import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const listByCompany = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({
  useCompany: () => ({ company: { id: 3 } })
}));
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getExportHistoryRepository: () => ({ listByCompany }) }
}));
const showSuccess = vi.fn();
vi.mock('@/shared/lib/utils/toast', () => ({ showSuccess: (m: string) => showSuccess(m), showError: vi.fn() }));

import { ExportHistoryDialog } from '../ExportHistoryDialog';

const entry = {
  id: 1,
  companyId: 3,
  type: 'sales',
  period: '202510',
  format: 'zip',
  opportunity: '03',
  correlative: '01',
  recordCount: 47812,
  fileName: 'LE20601234571202510001404000311.zip',
  filePath: '/tmp/f.zip',
  fileHash: '9f3c1a7e0d5b6c8a2e4f1b3d7a9c0e5f8b2d4a6c1e3f5a7b9d0c2e4f6a8b20d',
  createdAt: new Date(2025, 9, 14, 10, 58)
};

describe('ExportHistoryDialog', () => {
  beforeEach(() => {
    listByCompany.mockReset();
    showSuccess.mockReset();
  });

  it('lista los exports con oportunidad, filas y hash acortado', async () => {
    listByCompany.mockResolvedValue([entry]);
    render(<ExportHistoryDialog open onOpenChange={() => undefined} />);
    expect(await screen.findByText('03 — Ajustes posteriores (01)')).toBeInTheDocument();
    expect(screen.getByText('47,812')).toBeInTheDocument();
    expect(screen.getByText('9f3c1a7e0d…b20d')).toBeInTheDocument();
    expect(screen.getByText('1 export de esta empresa')).toBeInTheDocument();
  });

  it('copia el hash completo al portapapeles', async () => {
    listByCompany.mockResolvedValue([entry]);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ExportHistoryDialog open onOpenChange={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar hash' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(entry.fileHash));
    expect(showSuccess).toHaveBeenCalledWith('Hash copiado');
  });

  it('avisa cuando no hay exports', async () => {
    listByCompany.mockResolvedValue([]);
    render(<ExportHistoryDialog open onOpenChange={() => undefined} />);
    expect(await screen.findByText(/Aún no hay exports/)).toBeInTheDocument();
  });
});
