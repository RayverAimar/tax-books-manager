import { describe, it, expect } from 'vitest';
import { aPurchaseInvoice, aSalesInvoice } from '@/test/helpers/factories';
import { applyReconciliation, reconcile, splitByExisting, sumTotal, voucherKey } from '../reconcile';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

const CAR = '2010004721801FN010037856109';

function purchase(id: number, number: string, total: number, overrides: Partial<PurchaseInvoice> = {}) {
  return aPurchaseInvoice({
    id,
    voucherSeries: 'FN01',
    voucherNumberStart: number,
    totalAmount: total,
    taxableBaseTaxed: total / 1.18,
    vatAmountTaxed: total - total / 1.18,
    ...overrides
  });
}

describe('voucherKey', () => {
  it('identifica igual un comprobante con o sin ceros a la izquierda y en minúsculas', () => {
    const a = purchase(1, '0000357', 10, { voucherSeries: 'e001' });
    const b = purchase(2, '357', 10, { voucherSeries: 'E001' });
    expect(voucherKey('purchases', a)).toBe(voucherKey('purchases', b));
  });

  it('el mismo número de otro proveedor es otro comprobante', () => {
    const a = purchase(1, '357', 10);
    const b = purchase(2, '357', 10, { supplierDocNumber: '20555555555' });
    expect(voucherKey('purchases', a)).not.toBe(voucherKey('purchases', b));
  });

  it('en ventas usa el número del comprobante y el documento del cliente', () => {
    const a = aSalesInvoice({ voucherNumber: '0003814', customerDocNumber: '20137921601' });
    const b = aSalesInvoice({ voucherNumber: '3814', customerDocNumber: '20137921601' });
    expect(voucherKey('sales', a)).toBe(voucherKey('sales', b));
  });
});

describe('reconcile', () => {
  const local = [purchase(1, '1', 118), purchase(2, '2', 236), purchase(3, '3', 59)];
  const sire = [
    purchase(0, '1', 118, { sunatCorrelative: CAR }),
    purchase(0, '2', 250, { sunatCorrelative: CAR }),
    purchase(0, '9', 40, { sunatCorrelative: CAR })
  ];
  const result = reconcile('purchases', local, sire);

  it('separa coincidencias, montos distintos, solo en SIRE y solo en el libro', () => {
    expect(result.matched.map((p) => p.local.id)).toEqual([1]);
    expect(result.differing.map((p) => p.local.id)).toEqual([2]);
    expect(result.onlySire.map((i) => i.voucherNumberStart)).toEqual(['9']);
    expect(result.onlyLocal.map((i) => i.id)).toEqual([3]);
  });

  it('dice qué monto difiere y cuánto en cada lado', () => {
    const total = result.differing[0].diffs.find((d) => d.field === 'totalAmount');
    expect(total).toMatchObject({ label: 'Total CP', local: 236, sire: 250 });
  });

  it('un comprobante repetido se empareja una vez por cada aparición', () => {
    const twice = reconcile('purchases', [purchase(1, '5', 10)], [purchase(0, '5', 10), purchase(0, '5', 10)]);
    expect(twice.matched).toHaveLength(1);
    expect(twice.onlySire).toHaveLength(1);
  });
});

describe('applyReconciliation', () => {
  const local = [purchase(1, '1', 118), purchase(2, '2', 236), purchase(3, '3', 59)];
  const sire = [
    purchase(0, '1', 118, { sunatCorrelative: CAR }),
    purchase(0, '2', 250, { sunatCorrelative: CAR }),
    purchase(0, '9', 40, { sunatCorrelative: CAR })
  ];
  const result = reconcile('purchases', local, sire);

  it('sin elegir nada solo guarda el CAR de SUNAT y deja abiertas las diferencias', () => {
    const { records, pending } = applyReconciliation(result, local, { useSire: new Set(), addFromSire: new Set() });
    expect(records.map((r) => [r.id, r.totalAmount, r.sunatCorrelative])).toEqual([
      [1, 118, CAR],
      [2, 236, CAR],
      [3, 59, null]
    ]);
    expect(pending).toBe(3);
  });

  it('usar SIRE reemplaza los montos conservando la fila, y agregar suma lo que faltaba', () => {
    const { records, pending } = applyReconciliation(result, local, {
      useSire: new Set([result.differing[0]]),
      addFromSire: new Set(result.onlySire)
    });
    expect(records.map((r) => [r.id, r.totalAmount])).toEqual([
      [1, 118],
      [2, 250],
      [3, 59],
      [0, 40]
    ]);
    expect(pending).toBe(1);
  });
});

describe('splitByExisting', () => {
  it('al agregar un archivo deja fuera lo que el mes ya tiene, aunque venga repetido', () => {
    const existing = [purchase(1, '1', 118)];
    const incoming = [purchase(0, '0001', 118), purchase(0, '1', 118), purchase(0, '2', 59)];
    const { fresh, repeated } = splitByExisting('purchases', existing, incoming);
    expect(repeated).toHaveLength(1);
    expect(fresh.map((i) => i.voucherNumberStart)).toEqual(['1', '2']);
  });
});

describe('sumTotal', () => {
  it('suma el Total CP redondeado a céntimos', () => {
    expect(sumTotal([purchase(1, '1', 0.1), purchase(2, '2', 0.2)])).toBe(0.3);
  });
});
