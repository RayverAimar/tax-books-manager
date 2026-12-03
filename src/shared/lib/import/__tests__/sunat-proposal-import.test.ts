import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { importSalesCSV, importSalesTXT } from '@/features/sales/lib/sales-import';
import { importPurchasesCSV, importPurchasesTXT } from '@/features/purchases/lib/purchases-import';
import { exportSalesTXT, exportPurchasesTXT, exportSalesCSV } from '@/shared/lib/export/generic-export';
import { processZipFile } from '../bulk-zip-import';
import { aSalesInvoice, aPurchaseInvoice } from '@/test/helpers/factories';
import { PeriodUtils } from '@/core/domain/entities/period.entity';

// Headers as they appear in the proposal downloaded from SIRE.
const SIRE_SALES_PROPOSAL_HEADER =
  'Ruc,Razon Social,Periodo,CAR SUNAT,Fecha de emisión,Fecha Vcto/Pago,Tipo CP/Doc.,Serie del CDP,' +
  'Nro CP o Doc. Nro Inicial (Rango),Nro Final (Rango),Tipo Doc Identidad,Nro Doc Identidad,' +
  'Apellidos Nombres/ Razón Social,Valor Facturado Exportación,BI Gravada,Dscto BI,IGV / IPM,Dscto IGV / IPM,' +
  'Mto Exonerado,Mto Inafecto,ISC,BI Grav IVAP,IVAP,ICBPER,Otros Tributos,Total CP,Moneda,Tipo Cambio,' +
  'Fecha Emisión Doc Modificado,Tipo CP Modificado,Serie CP Modificado,Nro CP Modificado,' +
  'ID Proyecto Operadores Atribución,Tipo de Nota,Est. Comp,Valor FOB Embarcado,Valor OP Gratuitas,' +
  'Tipo Operación,DAM / CP,CLU';

const SIRE_PURCHASES_PROPOSAL_HEADER =
  'RUC,Apellidos y Nombres o Razón social,Periodo,CAR SUNAT,Fecha de emisión,Fecha Vcto/Pago,Tipo CP/Doc.,' +
  'Serie del CDP,Año,Nro CP o Doc. Nro Inicial (Rango),Nro Final (Rango),Tipo Doc Identidad,Nro Doc Identidad,' +
  'Apellidos Nombres/ Razón  Social,BI Gravado DG,IGV / IPM DG,BI Gravado DGNG,IGV / IPM DGNG,BI Gravado DNG,' +
  'IGV / IPM DNG,Valor Adq. NG,ISC,ICBPER,Otros Trib/ Cargos,Total CP,Moneda,Tipo de Cambio,' +
  'Fecha Emisión Doc Modificado,Tipo CP Modificado,Serie CP Modificado,COD. DAM O DSI,Nro CP Modificado,' +
  'Clasif de Bss y Sss,ID Proyecto Operadores,PorcPart,IMB,CAR Orig/ Ind E o I,Detracción,Tipo de Nota,' +
  'Est. Comp.,Incal,' +
  Array.from({ length: 39 }, (_, i) => `CLU${i + 1}`).join(',');

const SALES_PROPOSAL_ROW =
  '20100000001,EMPRESA DEMO SAC,202505,2010000000101F0010000000042,06/05/2025,,01,F001,42,,6,20200000002,' +
  'CLIENTE DEMO SRL,0,100.00,0,18.00,0,0,0,0,0,0,0,0,118.00,PEN,1.000,,,,,,1,0,0,0,,,';

const PURCHASES_PROPOSAL_ROW =
  '20100000001,EMPRESA DEMO SAC,202505,2030000000301E0010000000042,26/05/2025,,01,E001,,42,,6,20300000003,' +
  'PROVEEDOR DEMO EIRL,288.81,51.99,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,340.80,PEN,1.000,,,,,,,,,0.00,,' +
  ',,1,0' +
  ','.repeat(39);

describe('importación de la propuesta descargada de SIRE', () => {
  it('ventas: reconoce las 40 columnas de SUNAT y guarda los importes en su campo', async () => {
    const result = await importSalesCSV(`\uFEFF${SIRE_SALES_PROPOSAL_HEADER}\n${SALES_PROPOSAL_ROW}`);

    expect(result.errors).toEqual([]);
    expect(result.data[0]).toMatchObject({
      ruc: '20100000001',
      businessName: 'EMPRESA DEMO SAC',
      issueDate: '2025-05-06',
      voucherSeries: 'F001',
      voucherNumber: '42',
      customerDocNumber: '20200000002',
      customerName: 'CLIENTE DEMO SRL',
      taxableBase: 100,
      vatAmount: 18,
      totalAmount: 118,
      exchangeRate: 1
    });
  });

  it('compras: reconoce los nombres de SUNAT, incluidos Detracción, Est. Comp. e Incal', async () => {
    const result = await importPurchasesCSV(`${SIRE_PURCHASES_PROPOSAL_HEADER}\n${PURCHASES_PROPOSAL_ROW}`);

    expect(result.errors).toEqual([]);
    expect(result.data[0]).toMatchObject({
      voucherNumberStart: '42',
      supplierName: 'PROVEEDOR DEMO EIRL',
      taxableBaseTaxed: 288.81,
      vatAmountTaxed: 51.99,
      totalAmount: 340.8,
      voucherStatus: '1',
      inconsistencyIndicator: '0'
    });
  });

  it('deja vacía la fecha 01/01/0001 que SUNAT usa para "sin fecha"', async () => {
    const row = PURCHASES_PROPOSAL_ROW.replace('26/05/2025,,', '26/05/2025,01/01/0001,');
    const result = await importPurchasesCSV(`${SIRE_PURCHASES_PROPOSAL_HEADER}\n${row}`);
    expect(result.data[0]).toMatchObject({ issueDate: '2025-05-26', dueDate: null });
  });

  it('sigue rechazando una columna que nadie reconoce', async () => {
    const header = SIRE_SALES_PROPOSAL_HEADER.replace('Razon Social', 'Columna Inventada');
    const result = await importSalesCSV(`${header}\n${SALES_PROPOSAL_ROW}`);

    expect(result.success).toBe(false);
    expect(result.errors.join(' ')).toMatch(/Columna Inventada/);
  });

  it('lee por posición un TXT de la propuesta sin cabecera y con "|" al final', async () => {
    const txt = SALES_PROPOSAL_ROW.split(',').join('|') + '|';
    const result = await importSalesTXT(txt);

    expect(result.errors).toEqual([]);
    expect(result.data[0]).toMatchObject({ voucherNumber: '42', totalAmount: 118 });
  });
});

describe('ida y vuelta con los archivos de SIRE de la app', () => {
  it('ventas: el TXT exportado, sin cabecera, se vuelve a importar igual, negativos incluidos', async () => {
    const original = aSalesInvoice({ voucherType: '07', taxableBase: -100, vatAmount: -18, totalAmount: -118 });
    const result = await importSalesTXT(exportSalesTXT([original]));

    expect(result.errors).toEqual([]);
    expect(result.data[0]).toMatchObject({
      voucherSeries: original.voucherSeries,
      voucherNumber: original.voucherNumber,
      taxableBase: -100,
      vatAmount: -18,
      totalAmount: -118
    });
  });

  it('compras: el TXT exportado se vuelve a importar igual', async () => {
    const original = aPurchaseInvoice();
    const result = await importPurchasesTXT(exportPurchasesTXT([original]));

    expect(result.errors).toEqual([]);
    expect(result.data[0]).toMatchObject({
      supplierDocNumber: original.supplierDocNumber,
      totalAmount: original.totalAmount
    });
  });

  it('el ZIP histórico acepta la propuesta de SIRE en CSV y el TXT de la app', async () => {
    const period = PeriodUtils.getLastValidPeriod();
    const zip = new JSZip();
    zip.folder('ventas')!.file(`${period}.csv`, `${SIRE_SALES_PROPOSAL_HEADER}\n${SALES_PROPOSAL_ROW}`);
    zip.folder('compras')!.file(`${period}.TXT`, exportPurchasesTXT([aPurchaseInvoice()]));
    const blob = await zip.generateAsync({ type: 'blob' });

    const result = await processZipFile(new File([blob], 'datos.zip'));

    expect(result.errors).toEqual([]);
    expect(result.validatedFiles).toHaveLength(2);
  });

  it('el CSV de la app sigue importándose', async () => {
    const result = await importSalesCSV(exportSalesCSV([aSalesInvoice()]));
    expect(result.errors).toEqual([]);
  });
});
