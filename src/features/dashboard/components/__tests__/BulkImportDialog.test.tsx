import { describe, it, expect, vi } from 'vitest';

const useCompanyMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));

const zip = vi.hoisted(() => ({
  processZipFile: vi.fn(),
  checkPeriodCollisions: vi.fn(),
  findForeignRucs: vi.fn(),
  importValidatedFiles: vi.fn()
}));
vi.mock('@/shared/lib/import/bulk-zip-import', () => zip);

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BulkImportDialog } from '../BulkImportDialog';
import { aCompany } from '@/test/helpers/factories';

describe('BulkImportDialog (smoke)', () => {
  it('renderiza cuando está abierto', () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    render(<BulkImportDialog open onOpenChange={() => undefined} />);
    expect(screen.getByText(/Importar Datos/i)).toBeInTheDocument();
  });

  it('no renderiza cuando está cerrado', () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    const { container } = render(<BulkImportDialog open={false} onOpenChange={() => undefined} />);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe('BulkImportDialog con meses que ya tienen datos', () => {
  it('la decisión del último mes repetido llega a la importación', async () => {
    useCompanyMock.mockReturnValue({ company: aCompany() });
    const files = [{ path: 'compras/202510.csv', period: '202510', type: 'purchases', content: '' }];
    zip.processZipFile.mockResolvedValue({ success: true, filesProcessed: 1, errors: [], validatedFiles: files });
    zip.findForeignRucs.mockResolvedValue([]);
    zip.checkPeriodCollisions.mockResolvedValue([
      { period: '202510', type: 'purchases', existingRecordCount: 66, declared: true }
    ]);
    zip.importValidatedFiles.mockResolvedValue({
      success: true,
      filesProcessed: 1,
      recordsImported: 3,
      recordsSkipped: 66,
      errors: [],
      periodCollisions: []
    });

    const { container } = render(<BulkImportDialog open onOpenChange={() => undefined} />);
    const input = container.ownerDocument.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'datos.zip', { type: 'application/zip' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Importar' }));

    expect(await screen.findByText(/está declarado a SUNAT/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar a los existentes' }));

    await waitFor(() => expect(zip.importValidatedFiles).toHaveBeenCalled());
    const decisions = zip.importValidatedFiles.mock.calls[0][2] as Map<string, string>;
    expect(decisions.get('202510-purchases')).toBe('append');
  });
});
