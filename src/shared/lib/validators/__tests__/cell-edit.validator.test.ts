import { describe, it, expect } from 'vitest';
import { checkCellEdit, cellIssuesOf } from '../cell-edit.validator';
import { validateRceRow } from '@/shared/lib/export/pvsire-row-validator';
import { aSalesInvoice, aPurchaseInvoice } from '@/test/helpers/factories';

const sale = aSalesInvoice({
  voucherType: '03',
  voucherSeries: 'B001',
  customerDocType: '1',
  customerDocNumber: '45678912'
});
const period = sale.period ?? '';

function edit(field: string, value: unknown, before = sale) {
  return checkCellEdit('sales', before, { ...before, [field]: value }, [field], period);
}

describe('checkCellEdit', () => {
  it('guarda un valor válido', () => {
    expect(edit('voucherSeries', 'B002')).toEqual({ status: 'ok' });
  });

  it('rechaza un tipo de comprobante que no existe y dice qué códigos acepta SUNAT', () => {
    const result = edit('voucherType', 'zz');
    expect(result).toMatchObject({ status: 'rejected', title: 'No se guardó Tipo CP/Doc.' });
    expect(result.status !== 'ok' && result.description).toMatch(/"zz".*Tabla 10 de SUNAT/);
  });

  it('un tipo válido que deja la serie inválida se guarda avisando qué columna corregir y por qué', () => {
    const result = edit('voucherType', '05');
    expect(result).toMatchObject({ status: 'inconsistent', title: 'Se guardó, pero Serie del CDP quedó inválido' });
    expect(result.status !== 'ok' && result.description).toMatch(
      /Tipo CP\/Doc\. = "05".*boleto aéreo usa un solo dígito/
    );
  });

  it('cambiar DNI por RUC no se bloquea: el número se corrige después', () => {
    expect(edit('customerDocType', '6').status).toBe('inconsistent');
    const nowRuc = { ...sale, customerDocType: '6' };
    expect(edit('customerDocNumber', '20100070970', nowRuc)).toEqual({ status: 'ok' });
  });

  it('rechaza un "|" en la razón social porque rompe el TXT de SIRE', () => {
    const result = edit('customerName', 'CLIENTE | SAC');
    expect(result).toMatchObject({ status: 'rejected' });
    expect(result.status !== 'ok' && result.description).toMatch(/separar campos y filas del TXT/);
  });

  it('solo cuentan los errores nuevos: una fila con errores previos se puede seguir editando', () => {
    const broken = { ...sale, voucherSeries: '!!' };
    expect(edit('customerName', 'OTRO CLIENTE', broken)).toEqual({ status: 'ok' });
  });
});

describe('validación de filas para el TXT', () => {
  it('compras: un salto de línea en el proveedor es un error de exportación', () => {
    const purchase = aPurchaseInvoice({ supplierName: 'PROVEEDOR\nSAC' });
    const errors = validateRceRow(purchase, purchase.period ?? '').errors;
    expect(errors.some((e) => e.field === 'supplierName' && e.code === 990)).toBe(true);
  });

  it('cellIssuesOf devuelve el motivo por columna', () => {
    const issues = cellIssuesOf('sales', { ...sale, voucherType: '05' }, period);
    expect(issues.get('voucherSeries')).toMatch(/boleto aéreo/);
  });
});

describe('cellIssuesOf juzga la fila como saldrá en el ZIP de SIRE', () => {
  const declared = aPurchaseInvoice({ sunatCorrelative: '2010004721801FN010037856109', exchangeRate: 1 });

  it('el CAR que trae la propuesta de SUNAT no se marca: el export lo deja vacío', () => {
    expect(cellIssuesOf('purchases', declared, declared.period ?? '').has('sunatCorrelative')).toBe(false);
  });

  it('el tipo de cambio en soles no se marca: el export lo quita', () => {
    expect(cellIssuesOf('purchases', declared, declared.period ?? '').has('exchangeRate')).toBe(false);
  });

  it('la razón social vacía no se marca si hay nombre de empresa para completarla', () => {
    const noName = aSalesInvoice({ ...sale, businessName: '' });
    expect(cellIssuesOf('sales', noName, period, 'RESTAURANT EJEMPLO EIRL').has('businessName')).toBe(false);
  });

  it('un error que el export no corrige se sigue marcando', () => {
    const badSeries = aPurchaseInvoice({ voucherSeries: 'X' });
    expect(cellIssuesOf('purchases', badSeries, badSeries.period ?? '').has('voucherSeries')).toBe(true);
  });
});
