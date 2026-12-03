import { describe, it, expect } from 'vitest';
import { nextAdjustmentCorrelative, normalizeCorrelative, recommendSireOpportunity } from '../sire-recommendation';

type Entry = Parameters<typeof recommendSireOpportunity>[0][number];

const entry = (overrides: Partial<Entry>): Entry => ({
  type: 'sales',
  period: '202510',
  opportunity: '02',
  correlative: null,
  createdAt: new Date(2025, 10, 10, 9, 2),
  ...overrides
});

const ctx = { type: 'sales' as const, periodCode: '202510', declared: false };

describe('recommendSireOpportunity', () => {
  it('recomienda 02 en el primer envío de un periodo no declarado', () => {
    const result = recommendSireOpportunity([], ctx);
    expect(result.opportunity).toBe('02');
    expect(result.correlative).toBeUndefined();
    expect(result.reason).toBe(
      'Primer envío de este periodo: subes tu registro completo en lugar de la propuesta de SUNAT.'
    );
  });

  it('recomienda 03 con correlativo 01 si el periodo está declarado y no hay ajustes', () => {
    const result = recommendSireOpportunity([], { ...ctx, declared: true });
    expect(result).toEqual({
      opportunity: '03',
      correlative: '01',
      reason: 'Este periodo ya se envió: un cambio ahora es un ajuste posterior.'
    });
  });

  it('recomienda 03 con la fecha del primer envío cuando ya existe un export 02', () => {
    const result = recommendSireOpportunity([entry({ createdAt: new Date(2025, 10, 7, 18, 40) })], ctx);
    expect(result.opportunity).toBe('03');
    expect(result.reason).toBe('Este periodo ya se envió el 07/11/2025: un cambio ahora es un ajuste posterior.');
  });

  it('también cuenta un export 01 como envío previo', () => {
    expect(recommendSireOpportunity([entry({ opportunity: '01' })], ctx).opportunity).toBe('03');
  });

  it('usa el mayor correlativo 03 anterior más uno', () => {
    const history = [
      entry({}),
      entry({ opportunity: '03', correlative: '01' }),
      entry({ opportunity: '03', correlative: '03' }),
      entry({ opportunity: '03', correlative: '02' })
    ];
    expect(recommendSireOpportunity(history, ctx).correlative).toBe('04');
  });

  it('ignora exports de otro tipo o periodo', () => {
    const history = [entry({ type: 'purchases' }), entry({ period: '202509' })];
    expect(recommendSireOpportunity(history, ctx).opportunity).toBe('02');
  });

  it('un ajuste 03 de otro periodo no sube el correlativo', () => {
    const history = [entry({ opportunity: '03', correlative: '05', period: '202509' })];
    expect(nextAdjustmentCorrelative(history, 'sales', '202510')).toBe('01');
  });
});

describe('normalizeCorrelative', () => {
  it.each([
    ['1', '01'],
    ['12', '12'],
    ['07', '07']
  ])('acepta %s como %s', (raw, expected) => {
    expect(normalizeCorrelative(raw)).toBe(expected);
  });

  it.each([[''], ['0'], ['00'], ['ab']])('rechaza "%s"', (raw) => {
    expect(normalizeCorrelative(raw)).toBeNull();
  });
});
