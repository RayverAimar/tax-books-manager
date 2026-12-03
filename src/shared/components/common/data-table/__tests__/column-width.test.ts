import { describe, it, expect } from 'vitest';
import { fitColumnWidth, widestContentOf } from '../column-width';
import type { InvoiceField } from '../invoice-fields';

const field = (label: string, dataType: InvoiceField['dataType'] = 'string'): InvoiceField => ({
  field: 'x',
  label,
  dataType,
  decimals: 2
});

describe('fitColumnWidth', () => {
  it('keeps two-character code columns narrower than dates', () => {
    expect(fitColumnWidth(field('Tipo CP/Doc.'), '00')).toBeLessThan(
      fitColumnWidth(field('Fecha de emisión'), '00/00/0000')
    );
  });

  it('is wide enough for the header split into two lines', () => {
    const narrow = fitColumnWidth(field('Tipo Doc Identidad'), '0');
    expect(narrow).toBeGreaterThanOrEqual(fitColumnWidth(field('Identidad'), '0'));
  });

  it('grows with the widest expected content', () => {
    expect(fitColumnWidth(field('RUC'), '00000000000')).toBeGreaterThan(fitColumnWidth(field('RUC'), '0'));
  });

  it('falls back to a per-type sample when a field has none', () => {
    expect(widestContentOf(field('Total', 'float'), {})).toBe('999,999,999.99');
    expect(widestContentOf({ ...field('Moneda'), field: 'currency' }, { currency: 'USD' })).toBe('USD');
  });
});
