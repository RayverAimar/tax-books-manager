import { describe, it, expect } from 'vitest';
import { keyColumnTone } from '../column-highlighting';

describe('keyColumnTone', () => {
  it('marca las columnas con las que se verifica el IGV de ventas', () => {
    expect(keyColumnTone('sales', 'taxableBase')).toBe('key');
    expect(keyColumnTone('sales', 'vatAmount')).toBe('key');
    expect(keyColumnTone('sales', 'totalAmount')).toBe('key');
    expect(keyColumnTone('sales', 'ruc')).toBeNull();
  });

  it('en compras incluye el valor no gravado', () => {
    expect(keyColumnTone('purchases', 'nonTaxableValue')).toBe('key');
    expect(keyColumnTone('purchases', 'vatAmountTaxed')).toBe('key');
    expect(keyColumnTone('sales', 'nonTaxableValue')).toBeNull();
  });

  it('el % IGV se resalta más fuerte', () => {
    expect(keyColumnTone('sales', 'vatPercentage')).toBe('strong');
    expect(keyColumnTone('purchases', 'vatPercentage')).toBe('strong');
  });
});
