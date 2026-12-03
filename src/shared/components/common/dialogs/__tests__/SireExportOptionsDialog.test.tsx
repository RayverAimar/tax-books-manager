import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const listForPeriod = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({
  useCompany: () => ({ company: { id: 7 } })
}));
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: { getExportHistoryRepository: () => ({ listForPeriod }) }
}));

import { SireExportOptionsDialog } from '../SireExportOptionsDialog';

const history = (opportunity: string, correlative: string | null = null) => ({
  id: 1,
  companyId: 7,
  type: 'sales',
  period: '202510',
  format: 'zip',
  opportunity,
  correlative,
  recordCount: 10,
  fileName: 'f',
  filePath: '/f',
  fileHash: 'h',
  createdAt: new Date(2025, 10, 7)
});

function renderDialog(props: Partial<Parameters<typeof SireExportOptionsDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <SireExportOptionsDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      type="sales"
      periodCode="202510"
      declared={false}
      format="zip"
      recordCount={50000}
      {...props}
    />
  );
  return { onConfirm, onOpenChange };
}

describe('SireExportOptionsDialog', () => {
  beforeEach(() => listForPeriod.mockReset());

  it('preselecciona 02 y lo marca como recomendado en el primer envío', async () => {
    listForPeriod.mockResolvedValue([]);
    renderDialog();
    await screen.findByText(/Primer envío de este periodo/);
    expect(screen.getByRole('radio', { name: /Reemplaza propuesta/ })).toBeChecked();
    expect(screen.getByText('Recomendado')).toBeInTheDocument();
  });

  it('preselecciona 03 con el siguiente correlativo cuando ya hubo envíos', async () => {
    listForPeriod.mockResolvedValue([history('02'), history('03', '01')]);
    renderDialog();
    await screen.findByText(/Este periodo ya se envió el 07\/11\/2025/);
    // Only this book and period: a company-wide recent list could miss older sends of it.
    expect(listForPeriod).toHaveBeenCalledWith(expect.any(Number), 'sales', expect.stringMatching(/^\d{6}$/));
    expect(screen.getByRole('radio', { name: /Ajustes posteriores/ })).toBeChecked();
    expect(screen.getByLabelText(/Correlativo/)).toHaveValue('02');
  });

  it('rellena a dos dígitos al salir del campo y al confirmar', async () => {
    listForPeriod.mockResolvedValue([]);
    const { onConfirm } = renderDialog({ declared: true });
    const input = await screen.findByLabelText(/Correlativo/);
    fireEvent.change(input, { target: { value: '5' } });
    fireEvent.blur(input);
    expect(input).toHaveValue('05');
    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generar archivo' }));
    expect(onConfirm).toHaveBeenCalledWith({ opportunity: '03', correlative: '07' });
  });

  it('muestra error si el correlativo es 00', async () => {
    listForPeriod.mockResolvedValue([]);
    const { onConfirm } = renderDialog({ declared: true });
    const input = await screen.findByLabelText(/Correlativo/);
    fireEvent.change(input, { target: { value: '00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generar archivo' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirma 01 sin correlativo', async () => {
    listForPeriod.mockResolvedValue([]);
    const { onConfirm } = renderDialog();
    await screen.findByText(/Primer envío/);
    fireEvent.click(screen.getByRole('radio', { name: /Acepta propuesta/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Generar archivo' }));
    expect(onConfirm).toHaveBeenCalledWith({ opportunity: '01' });
  });

  it('describe formato, periodo y cantidad de registros en el pie', async () => {
    listForPeriod.mockResolvedValue([]);
    renderDialog({ format: 'txt' });
    await waitFor(() =>
      expect(screen.getByText(/Exportando TXT de SIRE · Octubre 2025 · 50,000 registros/)).toBeInTheDocument()
    );
  });
});
