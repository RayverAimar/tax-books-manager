import { describe, it, expect } from 'vitest';
import { foreignRucs } from '../foreign-ruc';

describe('foreignRucs', () => {
  it('lista una vez cada RUC que no es el de la empresa e ignora los vacíos', () => {
    const rows = [{ ruc: '20498053573' }, { ruc: '20999999973' }, { ruc: '20498053573' }, { ruc: null }, {}];
    expect(foreignRucs(rows, '20999999973')).toEqual(['20498053573']);
  });
});
