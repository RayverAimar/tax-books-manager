import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { open } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import JSZip from 'jszip';
import { buildPurchasesCsv } from '@/test/helpers/csv';
import { aCompany, aPurchaseInvoice } from '@/test/helpers/factories';

const setSireCheck = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({
  useCompany: () => ({ company: aCompany({ ruc: '20498053573' }) })
}));
vi.mock('@/core/presentation/contexts/period.context', () => ({ usePeriod: () => ({ setSireCheck }) }));

const repo = vi.hoisted(() => ({ getAll: vi.fn(), replacePeriodRecords: vi.fn() }));
const periodRepo = vi.hoisted(() => ({ saveSireCheck: vi.fn() }));
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: {
    getPurchasesRepository: () => repo,
    getSalesRepository: () => repo,
    getPeriodRepository: () => periodRepo
  }
}));

import { SireReconcileDialog } from '../SireReconcileDialog';

const PERIOD = '202510';
const CAR = '2010004721801FN010037856109';

function sireRow(number: string, total: number, ruc = '20498053573') {
  return {
    ruc,
    period: PERIOD,
    sunatCorrelative: CAR,
    issueDate: '10/10/2025',
    voucherType: '01',
    voucherSeries: 'FN01',
    voucherNumberStart: number,
    supplierDocType: '6',
    supplierDocNumber: '20100047218',
    supplierName: 'PROVEEDOR SAC',
    taxableBaseTaxed: +(total / 1.18).toFixed(2),
    vatAmountTaxed: +(total - total / 1.18).toFixed(2),
    totalAmount: total,
    currency: 'PEN'
  };
}

function bookRow(id: number, number: string, total: number) {
  return aPurchaseInvoice({
    id,
    period: PERIOD,
    voucherSeries: 'FN01',
    voucherNumberStart: number,
    supplierDocNumber: '20100047218',
    taxableBaseTaxed: +(total / 1.18).toFixed(2),
    vatAmountTaxed: +(total - total / 1.18).toFixed(2),
    totalAmount: total
  });
}

function sireFile(rows: Record<string, string | number>[]) {
  vi.mocked(open).mockResolvedValue('/descargas/propuesta.csv');
  vi.mocked(readFile).mockResolvedValue(new TextEncoder().encode(buildPurchasesCsv(rows)));
}

async function pickFile() {
  render(<SireReconcileDialog open onOpenChange={vi.fn()} type="purchases" periodCode={PERIOD} />);
  fireEvent.click(screen.getByRole('button', { name: 'Elegir archivo de SIRE…' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  repo.getAll.mockResolvedValue([bookRow(1, '1', 118), bookRow(2, '2', 236), bookRow(3, '3', 59)]);
  periodRepo.saveSireCheck.mockImplementation(async (_c, _p, _t, check) => ({ ...check, checkedAt: new Date() }));
});

describe('SireReconcileDialog', () => {
  it('muestra qué coincide, qué difiere y qué falta en cada lado', async () => {
    sireFile([sireRow('1', 118), sireRow('2', 250), sireRow('9', 40)]);
    await pickFile();

    expect(await screen.findByText('Montos distintos', { selector: 'h3' })).toBeInTheDocument();
    expect(screen.getByText(/Total CP: S\/\s?236\.00 en tu libro, S\/\s?250\.00 en SIRE/)).toBeInTheDocument();
    expect(screen.getByText('Solo en SIRE', { selector: 'h3' })).toBeInTheDocument();
    expect(screen.getByText('Solo en tu libro', { selector: 'h3' })).toBeInTheDocument();
  });

  it('guarda el CAR y solo cambia lo que el usuario eligió; deja el resto como pendiente', async () => {
    sireFile([sireRow('1', 118), sireRow('2', 250), sireRow('9', 40)]);
    await pickFile();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Usar SIRE: 01 FN01-2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar conciliación' }));

    await waitFor(() => expect(repo.replacePeriodRecords).toHaveBeenCalled());
    const saved = repo.replacePeriodRecords.mock.calls[0][2] as { id: number; totalAmount: number }[];
    expect(saved.map((r) => [r.id, r.totalAmount])).toEqual([
      [1, 118],
      [2, 250],
      [3, 59]
    ]);
    expect(
      saved.slice(0, 2).every((r) => (r as unknown as { sunatCorrelative: string }).sunatCorrelative === CAR)
    ).toBe(true);
    expect(periodRepo.saveSireCheck).toHaveBeenCalledWith(
      1,
      PERIOD,
      'purchases',
      expect.objectContaining({ fileName: 'propuesta.csv', recordCount: 3, totalAmount: 408, pending: 2 })
    );
    expect(setSireCheck).toHaveBeenCalledWith('purchases', expect.objectContaining({ pending: 2 }));
  });

  it('no concilia con un archivo de SIRE que se leyó a medias', async () => {
    vi.mocked(open).mockResolvedValue('/descargas/propuesta.zip');
    const zip = new JSZip();
    zip.file('bueno.csv', buildPurchasesCsv([sireRow('1', 118)]));
    zip.file('roto.csv', 'columna,que,no,existe\n1,2,3,4');
    vi.mocked(readFile).mockResolvedValue(new Uint8Array(await zip.generateAsync({ type: 'arraybuffer' })));
    await pickFile();

    expect(await screen.findByRole('alert')).toHaveTextContent('no se pudo leer completo');
    expect(repo.getAll).not.toHaveBeenCalled();
  });

  it('rechaza el archivo de otra empresa sin tocar el libro', async () => {
    sireFile([sireRow('1', 118, '20999999973')]);
    await pickFile();

    expect(await screen.findByRole('alert')).toHaveTextContent('El archivo es del RUC 20999999973');
    expect(repo.getAll).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Guardar conciliación' })).not.toBeInTheDocument();
  });
});
