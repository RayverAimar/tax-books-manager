import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() })
}));

import { toast } from 'sonner';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ExportPDFButton } from '../ExportPDFButton';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { aSalesInvoice } from '@/test/helpers/factories';
import type { PeriodSummaryData } from '@/shared/lib/export/pdf-export';

const data: PeriodSummaryData = {
  ruc: '20100070970',
  businessName: 'EMPRESA',
  registryType: 'RVIE',
  period: '2025/01',
  isDeclared: false,
  recordCount: 1,
  totals: { taxableBase: 100, vatTotal: 18, totalAmount: 118 }
};

describe('ExportPDFButton', () => {
  beforeEach(() => {
    vi.mocked(save).mockReset();
    vi.mocked(writeFile).mockReset();
    global.fetch = vi.fn(async () => {
      throw new Error('no logo');
    }) as unknown as typeof fetch;
  });

  it('renderiza el botón y respeta disabled', () => {
    render(<ExportPDFButton loadInvoices={async () => [aSalesInvoice()]} onCalculateData={() => data} disabled />);
    expect(screen.getByText('PDF').closest('button')).toBeDisabled();
  });

  it('cuando onCalculateData devuelve undefined muestra error', async () => {
    render(<ExportPDFButton loadInvoices={async () => []} onCalculateData={() => undefined} />);
    fireEvent.click(screen.getByText('PDF'));
    await waitFor(() => expect(save).not.toHaveBeenCalled());
  });

  it('flujo completo guarda archivo', async () => {
    vi.mocked(save).mockResolvedValueOnce('/tmp/r.pdf');
    vi.mocked(writeFile).mockResolvedValueOnce(undefined);
    render(<ExportPDFButton loadInvoices={async () => [aSalesInvoice()]} onCalculateData={() => data} />);
    fireEvent.click(screen.getByText('PDF'));
    await waitFor(() => expect(writeFile).toHaveBeenCalled());
  });

  it('el aviso nombra el archivo y cuántos registros resume', async () => {
    vi.mocked(save).mockResolvedValueOnce('/Users/conta/reporte_ventas.pdf');
    vi.mocked(writeFile).mockResolvedValueOnce(undefined);
    render(<ExportPDFButton loadInvoices={async () => [aSalesInvoice()]} onCalculateData={() => data} />);
    fireEvent.click(screen.getByText('PDF'));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Reporte PDF descargado',
        expect.objectContaining({
          description: 'reporte_ventas.pdf · 1 registro de ventas',
          action: expect.objectContaining({ label: 'Mostrar en carpeta' })
        })
      )
    );
  });

  it('en la barra compacta queda solo el ícono, con su nombre accesible', () => {
    render(<ExportPDFButton loadInvoices={async () => []} onCalculateData={() => data} compact />);
    expect(screen.getByRole('button', { name: 'PDF' })).not.toHaveTextContent('PDF');
  });
});
