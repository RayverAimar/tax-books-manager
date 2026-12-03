import { describe, it, expect } from 'vitest';
import { parseCellInput } from '../cell-input';

describe('parseCellInput', () => {
  it('vacío se guarda como null', () => {
    expect(parseCellInput('  ', 'float')).toEqual({ ok: true, value: null });
  });

  it('convierte fechas dd/mm/aaaa al formato de la base', () => {
    expect(parseCellInput('05/10/2025', 'date')).toEqual({ ok: true, value: '2025-10-05' });
  });

  it('rechaza un importe que no es número', () => {
    expect(parseCellInput('abc', 'float')).toMatchObject({ ok: false, title: 'Número decimal inválido' });
  });
  it('el tipo de cambio guarda los 3 decimales que pide SUNAT', () => {
    expect(parseCellInput('3.752', 'float', 3)).toEqual({ ok: true, value: 3.752 });
    expect(parseCellInput('118.456', 'float')).toEqual({ ok: true, value: 118.46 });
  });
});
