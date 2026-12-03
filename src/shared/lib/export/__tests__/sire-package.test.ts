import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { packSireZip } from '../sire-package';
import { buildXlsx } from '../xlsx-export';
import { exportPurchasesXLSX } from '../generic-export';
import { aPurchaseInvoice } from '@/test/helpers/factories';

describe('packSireZip', () => {
  it('guarda un único TXT con el nombre oficial dentro del ZIP', async () => {
    const bytes = await packSireZip('a|b|c', 'LE2012345678920240100140400021112');
    const zip = await JSZip.loadAsync(bytes);

    expect(Object.keys(zip.files)).toEqual(['LE2012345678920240100140400021112.txt']);
    expect(await zip.file('LE2012345678920240100140400021112.txt')!.async('string')).toBe('a|b|c');
  });
});

describe('buildXlsx', () => {
  async function sheetOf(bytes: Uint8Array): Promise<string> {
    return (await JSZip.loadAsync(bytes)).file('xl/worksheets/sheet1.xml')!.async('string');
  }

  it('deja los importes como números y los códigos como texto con sus ceros', async () => {
    const sheet = await sheetOf(await buildXlsx(['Doc', 'Total'], [['00000000', 118.5]]));

    expect(sheet).toContain('<c r="A2" t="inlineStr" s="0"><is><t xml:space="preserve">00000000</t></is></c>');
    expect(sheet).toContain('<c r="B2" s="0"><v>118.5</v></c>');
  });

  it('escapa el XML y quita caracteres de control', async () => {
    const sheet = await sheetOf(await buildXlsx(['Nombre'], [['A & B <C>\u0007']]));
    expect(sheet).toContain('A &amp; B &lt;C&gt;</t>');
  });

  it('el libro de compras lleva una columna por campo de SIRE', async () => {
    const sheet = await sheetOf(await exportPurchasesXLSX([aPurchaseInvoice()]));
    expect(sheet).toContain('<autoFilter ref="A1:CB2"/>');
  });
});
