import { describe, it, expect, beforeEach, vi } from 'vitest';
import JSZip from 'jszip';
import {
  processZipFile,
  checkPeriodCollisions,
  findForeignRucs,
  importValidatedFiles,
  type ZipFileInfo
} from '../bulk-zip-import';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { aPurchaseInvoice } from '@/test/helpers/factories';
import type { PurchasesRepository } from '@/core/domain/repositories';
import { buildSalesCsv, buildPurchasesCsv } from '@/test/helpers/csv';
import { initTestDb, mockHandler } from '@/test/helpers/repo';
import { PeriodUtils } from '@/core/domain/entities/period.entity';

async function zipToFile(zip: JSZip, name = 'datos.zip'): Promise<File> {
  const blob = await zip.generateAsync({ type: 'blob' });
  return new File([blob], name, { type: 'application/zip' });
}

describe('processZipFile', () => {
  it('falla si no hay archivos válidos', async () => {
    const zip = new JSZip();
    zip.file('readme.txt', 'hello');
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.success).toBe(false);
  });

  it('falla si la carpeta no es compras/ventas', async () => {
    const zip = new JSZip();
    zip.folder('otras')!.file('202408.csv', 'x');
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.errors.some((e) => /Carpeta inválida/.test(e.error))).toBe(true);
  });

  it('detecta period inválido', async () => {
    const zip = new JSZip();
    zip.folder('ventas')!.file('999999.csv', 'x');
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.errors.some((e) => /Mes inválido/.test(e.error))).toBe(true);
  });

  it('detecta period anterior a 202408', async () => {
    const zip = new JSZip();
    zip.folder('ventas')!.file('202407.csv', buildSalesCsv([{ ruc: '12345678901' }]));
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.errors.some((e) => /anterior a Agosto 2024/.test(e.error))).toBe(true);
  });

  it('exitoso con estructura válida', async () => {
    const validPeriod = PeriodUtils.getLastValidPeriod();
    const zip = new JSZip();
    zip.folder('ventas')!.file(`${validPeriod}.csv`, buildSalesCsv([{ ruc: '12345678901' }]));
    zip.folder('compras')!.file(`${validPeriod}.csv`, buildPurchasesCsv([{ ruc: '12345678901' }]));
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.success).toBe(true);
    expect(result.filesProcessed).toBe(2);
  });

  it('lee archivos guardados en Windows-1252, como los de Concar o Excel en español', async () => {
    const validPeriod = PeriodUtils.getLastValidPeriod();
    const csv = buildPurchasesCsv([{ ruc: '12345678901', supplierName: 'PEÑA & CÍA' }]);
    const latin1 = Uint8Array.from([...csv].map((c) => c.charCodeAt(0)));
    const zip = new JSZip();
    zip.folder('compras')!.file(`${validPeriod}.csv`, latin1);
    const result = await processZipFile(await zipToFile(zip));
    expect(result.success).toBe(true);
    expect(result.validatedFiles?.[0].content).toContain('PEÑA & CÍA');
  });

  it('rechaza extensiones no soportadas', async () => {
    const validPeriod = PeriodUtils.getLastValidPeriod();
    const zip = new JSZip();
    zip.folder('ventas')!.file(`${validPeriod}.xlsx`, 'x');
    const file = await zipToFile(zip);
    const result = await processZipFile(file);
    expect(result.errors.some((e) => /no soportado/.test(e.error))).toBe(true);
  });
});

describe('checkPeriodCollisions', () => {
  beforeEach(async () => {
    await initTestDb();
  });

  it('retorna colisiones cuando el periodo tiene datos', async () => {
    const validPeriod = PeriodUtils.getLastValidPeriod();
    mockHandler(() => [{ code: validPeriod, record_count: 10, last_modified: '2024-08-15', declared: 0 }]);
    const files: ZipFileInfo[] = [{ path: 'ventas/p.csv', period: validPeriod, type: 'sales', content: '' }];
    const collisions = await checkPeriodCollisions(files, 1);
    expect(collisions).toHaveLength(1);
    expect(collisions[0].existingRecordCount).toBe(10);
  });

  it('no colisiones cuando no hay datos previos', async () => {
    mockHandler(() => []);
    const validPeriod = PeriodUtils.getLastValidPeriod();
    const collisions = await checkPeriodCollisions(
      [{ path: 'p.csv', period: validPeriod, type: 'sales', content: '' }],
      1
    );
    expect(collisions).toHaveLength(0);
  });
});

describe('importValidatedFiles', () => {
  const period = PeriodUtils.getLastValidPeriod();
  const row = (number: string) => ({
    ruc: '20498053573',
    period,
    voucherType: '01',
    voucherSeries: 'F001',
    voucherNumberStart: number,
    supplierDocType: '6',
    supplierDocNumber: '20100070970',
    totalAmount: 118
  });
  const file: ZipFileInfo = {
    path: `compras/${period}.csv`,
    period,
    type: 'purchases',
    content: buildPurchasesCsv([row('1'), row('2')])
  };

  it('agregar a un mes con datos solo suma los comprobantes que no tenía', async () => {
    const appendRecords = vi.fn();
    vi.spyOn(RepositoryFactory, 'getPurchasesRepository').mockReturnValue({
      getAll: vi
        .fn()
        .mockResolvedValue([
          aPurchaseInvoice({ voucherSeries: 'F001', voucherNumberStart: '00000001', supplierDocNumber: '20100070970' })
        ]),
      appendRecords
    } as unknown as PurchasesRepository);

    const result = await importValidatedFiles([file], 1, new Map([[`${period}-purchases`, 'append' as const]]));

    expect(appendRecords.mock.calls[0][2].map((r: { voucherNumberStart: string }) => r.voucherNumberStart)).toEqual([
      '2'
    ]);
    expect(result).toMatchObject({ recordsImported: 1, recordsSkipped: 1, success: true });
  });

  it('encuentra los RUC de otra empresa antes de importar', async () => {
    expect(await findForeignRucs([file], '20999999973')).toEqual(['20498053573']);
    expect(await findForeignRucs([file], '20498053573')).toEqual([]);
  });
});
