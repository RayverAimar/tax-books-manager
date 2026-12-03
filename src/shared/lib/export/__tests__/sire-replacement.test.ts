import { describe, it, expect } from 'vitest';
import { prepareForSireReplacement } from '../sire-replacement';
import { validateForPvsire } from '../pvsire-row-validator';
import { aPurchaseInvoice, aSalesInvoice } from '@/test/helpers/factories';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

describe('prepareForSireReplacement', () => {
  it('vacía lo que SUNAT llena en la propuesta de compras', () => {
    const fromProposal = aPurchaseInvoice({
      currency: 'PEN',
      exchangeRate: 1,
      sunatCorrelative: '2030000000301E0010000000042',
      voucherStatus: '1',
      inconsistencyIndicator: '0'
    });
    const [prepared] = prepareForSireReplacement([fromProposal], 'purchases') as PurchaseInvoice[];

    expect(prepared).toMatchObject({
      exchangeRate: null,
      sunatCorrelative: null,
      voucherStatus: null,
      inconsistencyIndicator: null
    });
    expect(validateForPvsire([fromProposal], 'purchases', fromProposal.period ?? '').ok).toBe(false);
    expect(validateForPvsire([prepared], 'purchases', fromProposal.period ?? '').ok).toBe(true);
    expect(fromProposal.sunatCorrelative).toBe('2030000000301E0010000000042');
  });

  it('conserva el tipo de cambio en otra moneda', () => {
    const inDollars = aSalesInvoice({ currency: 'USD', exchangeRate: 3.75 });
    expect(prepareForSireReplacement([inDollars], 'sales')[0]).toMatchObject({ exchangeRate: 3.75 });
  });

  it('quita el tipo de cambio de ventas en soles', () => {
    const inSoles = aSalesInvoice({ currency: 'PEN', exchangeRate: 1 });
    expect(prepareForSireReplacement([inSoles], 'sales')[0]).toMatchObject({ exchangeRate: null });
  });

  it('completa con la empresa la razón social que falta', () => {
    const withoutName = aSalesInvoice({ businessName: '' });
    const [prepared] = prepareForSireReplacement([withoutName], 'sales', 'EMPRESA DEMO SAC');
    expect(prepared.businessName).toBe('EMPRESA DEMO SAC');
  });
});
