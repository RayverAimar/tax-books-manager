import { describe, it, expect } from 'vitest';
import { buildSireFileName, buildSireZipFileName } from '../sire-filename';

describe('buildSireFileName', () => {
  it('coincide con el ejemplo oficial del Manual API RVIE v30 (servicio 5.3)', () => {
    const name = buildSireZipFileName({
      ruc: '20100176450',
      period: '202302',
      type: 'sales',
      operationIndicator: '0'
    });
    expect(name).toBe('LE2010017645020230200140400020112.zip');
  });

  it('default: RVIE reemplaza propuesta, operativa, con info, PEN', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'sales' });
    expect(name).toBe('LE2012345678920240100140400021112.txt');
  });

  it('default: RCE reemplaza propuesta, operativa, con info, PEN', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'purchases' });
    expect(name).toBe('LE2012345678920240100080400021112.txt');
  });

  it('el ZIP lleva el mismo nombre que el TXT', () => {
    const options = { ruc: '20123456789', period: '202401', type: 'purchases' as const };
    expect(buildSireZipFileName(options).replace(/\.zip$/, '')).toBe(buildSireFileName(options).replace(/\.txt$/, ''));
  });

  it('opportunity 01 (acepta propuesta)', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'sales', opportunity: '01' });
    expect(name).toContain('14040001');
  });

  it('opportunity 03 (ajuste posterior) incluye correlativo', () => {
    const name = buildSireFileName({
      ruc: '20123456789',
      period: '202401',
      type: 'sales',
      opportunity: '03',
      correlative: '01'
    });
    expect(name).toBe('LE2012345678920240100140400031112' + '01.txt');
  });

  it('el correlativo se ignora fuera de los ajustes', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'sales', correlative: '07' });
    expect(name).toBe('LE2012345678920240100140400021112.txt');
  });

  it('moneda USD usa indicador 2', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'sales', currency: 'USD' });
    expect(name).toBe('LE2012345678920240100140400021122.txt');
  });

  it('sin info → indicador contenido 0', () => {
    const name = buildSireFileName({ ruc: '20123456789', period: '202401', type: 'sales', hasInfo: false });
    expect(name).toBe('LE2012345678920240100140400021012.txt');
  });
});
