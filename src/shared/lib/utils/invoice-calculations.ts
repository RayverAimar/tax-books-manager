/**
 * Invoice field calculations. Total = BI (Base Imponible) × (1 + %IGV/100), so
 * BI = Total / (1 + %IGV/100) and IGV = Total - BI.
 *
 * Purchases use only the DG fields (destinado a operaciones gravadas) so IGV rates stay
 * consistent; the gravable amount is Total minus the non-taxable value. The other
 * categories are DGNG (mixed use, proportional allocation) and DNG (no tax credit).
 */

import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

/** Snaps to the nearest integer when within epsilon, absorbing floating-point error in whole-number IGV rates. */
export function roundWithEpsilon(value: number, epsilon: number = 0.1): number {
  const rounded = Math.round(value);
  const diff = Math.abs(value - rounded);

  if (diff <= epsilon) {
    return rounded;
  }

  return Math.round(value * 100) / 100;
}

export function calculateSalesRelatedFields(
  invoice: SalesInvoice,
  columnId: string,
  newValue: unknown
): Partial<SalesInvoice> {
  const updates: Partial<SalesInvoice> = {
    [columnId]: newValue
  } as Partial<SalesInvoice>;

  if (columnId === 'vatPercentage') {
    const vatPercentage = typeof newValue === 'number' ? newValue : parseInt(String(newValue), 10);
    const totalAmount = invoice.totalAmount || 0;

    if (!isNaN(vatPercentage) && vatPercentage >= 0 && vatPercentage <= 100 && totalAmount > 0) {
      const taxableBase = totalAmount / (1 + vatPercentage / 100);
      const vatAmount = totalAmount - taxableBase;

      updates.vatPercentage = vatPercentage;
      updates.taxableBase = Number(taxableBase.toFixed(2));
      updates.vatAmount = Number(vatAmount.toFixed(2));
    }
  }

  if (columnId === 'totalAmount') {
    const totalAmount = typeof newValue === 'number' ? newValue : parseFloat(String(newValue));
    const vatPercentage = invoice.vatPercentage || 0;

    if (!isNaN(totalAmount) && totalAmount >= 0 && vatPercentage > 0) {
      const taxableBase = totalAmount / (1 + vatPercentage / 100);
      const vatAmount = totalAmount - taxableBase;

      updates.totalAmount = Number(totalAmount.toFixed(2));
      updates.taxableBase = Number(taxableBase.toFixed(2));
      updates.vatAmount = Number(vatAmount.toFixed(2));
    }
  }

  return updates;
}

export function calculatePurchaseRelatedFields(
  invoice: PurchaseInvoice,
  columnId: string,
  newValue: unknown
): Partial<PurchaseInvoice> {
  const updates: Partial<PurchaseInvoice> = {
    [columnId]: newValue
  } as Partial<PurchaseInvoice>;

  if (columnId === 'vatPercentage') {
    const vatPercentage = typeof newValue === 'number' ? newValue : parseInt(String(newValue), 10);
    const totalAmount = invoice.totalAmount || 0;

    if (!isNaN(vatPercentage) && vatPercentage >= 0 && vatPercentage <= 100 && totalAmount > 0) {
      const biDg = invoice.taxableBaseTaxed || 0;
      const biDgng = invoice.taxableBaseMixed || 0;
      const biDng = invoice.taxableBaseUntaxed || 0;
      const totalCurrentBi = biDg + biDgng + biDng;

      const newTotalTaxableBase = totalAmount / (1 + vatPercentage / 100);
      const newTotalVat = totalAmount - newTotalTaxableBase;

      updates.vatPercentage = vatPercentage;

      if (totalCurrentBi > 0) {
        const factorBi = newTotalTaxableBase / totalCurrentBi;
        const factorVat = newTotalVat / newTotalTaxableBase;

        if (biDg > 0) {
          const newBiDg = biDg * factorBi;
          updates.taxableBaseTaxed = Number(newBiDg.toFixed(2));
          updates.vatAmountTaxed = Number((newBiDg * factorVat).toFixed(2));
        }
        if (biDgng > 0) {
          const newBiDgng = biDgng * factorBi;
          updates.taxableBaseMixed = Number(newBiDgng.toFixed(2));
          updates.vatAmountMixed = Number((newBiDgng * factorVat).toFixed(2));
        }
        if (biDng > 0) {
          const newBiDng = biDng * factorBi;
          updates.taxableBaseUntaxed = Number(newBiDng.toFixed(2));
          updates.vatAmountUntaxed = Number((newBiDng * factorVat).toFixed(2));
        }
      }
    }
  }

  if (columnId === 'totalAmount') {
    const totalAmount = typeof newValue === 'number' ? newValue : parseFloat(String(newValue));
    const vatPercentage = invoice.vatPercentage || 0;
    const nonTaxableValue = invoice.nonTaxableValue || 0;

    if (!isNaN(totalAmount) && totalAmount >= 0 && vatPercentage > 0) {
      updates.totalAmount = Number(totalAmount.toFixed(2));

      const gravableAmount = totalAmount - nonTaxableValue;

      if (gravableAmount !== 0) {
        const taxableBaseTaxed = gravableAmount / (1 + vatPercentage / 100);
        const vatAmountTaxed = gravableAmount - taxableBaseTaxed;

        updates.taxableBaseTaxed = Number(taxableBaseTaxed.toFixed(2));
        updates.vatAmountTaxed = Number(vatAmountTaxed.toFixed(2));
      }
    }
  }

  return updates;
}

export function calculateSalesVatBreakdown(invoices: SalesInvoice[]): Array<{ rate: number; amount: number }> {
  const rateMap = new Map<number, number>();

  for (const invoice of invoices) {
    const taxableBase = invoice.taxableBase || 0;
    const vatAmount = invoice.vatAmount || 0;

    if (vatAmount === 0) continue;

    // Negative amounts work too: -26.95 / -149.69 = 18%
    let rate = 0;
    if (taxableBase !== 0) {
      const calculatedRate = (vatAmount / taxableBase) * 100;
      rate = roundWithEpsilon(calculatedRate);
    } else if (invoice.vatPercentage !== null && invoice.vatPercentage !== undefined) {
      rate = invoice.vatPercentage;
    }

    const currentAmount = rateMap.get(rate) || 0;
    rateMap.set(rate, currentAmount + vatAmount);
  }

  return Array.from(rateMap.entries())
    .map(([rate, amount]) => ({
      rate,
      amount: Number(amount.toFixed(2))
    }))
    .sort((a, b) => b.rate - a.rate);
}

export function calculatePurchasesVatBreakdown(invoices: PurchaseInvoice[]): Array<{ rate: number; amount: number }> {
  const rateMap = new Map<number, number>();

  for (const invoice of invoices) {
    const biDg = invoice.taxableBaseTaxed || 0;
    const biDgng = invoice.taxableBaseMixed || 0;
    const biDng = invoice.taxableBaseUntaxed || 0;
    const vatDg = invoice.vatAmountTaxed || 0;
    const vatDgng = invoice.vatAmountMixed || 0;
    const vatDng = invoice.vatAmountUntaxed || 0;

    const totalBi = biDg + biDgng + biDng;
    const totalVat = vatDg + vatDgng + vatDng;

    if (totalVat === 0) continue;

    // Negative amounts work too: -26.95 / -149.69 = 18%
    let rate = 0;
    if (totalBi !== 0) {
      const calculatedRate = (totalVat / totalBi) * 100;
      rate = roundWithEpsilon(calculatedRate);
    } else if (invoice.vatPercentage !== null && invoice.vatPercentage !== undefined) {
      rate = invoice.vatPercentage;
    }

    const currentAmount = rateMap.get(rate) || 0;
    rateMap.set(rate, currentAmount + totalVat);
  }

  return Array.from(rateMap.entries())
    .map(([rate, amount]) => ({
      rate,
      amount: Number(amount.toFixed(2))
    }))
    .sort((a, b) => b.rate - a.rate);
}
