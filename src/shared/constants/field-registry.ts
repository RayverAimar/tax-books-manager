import type { SupportedDataType } from '@/shared/types/common.types';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { SunatSalesFields, SunatPurchaseFields, CalculatedFields } from '@/shared/types/sunat.types';

interface BaseSunatFieldMapping {
  sunatHeader: string;
  dbColumn: string;
  displayLabel: string;
  dataType: SupportedDataType;
  description: string;
  /**
   * Export an empty value regardless of the DB value, for SIRE positions SUNAT fills in itself (RCE pos 38-41): the
   * file needs the column, empty.
   */
  sireAutoFilled?: boolean;
  /**
   * Decimals to emit on export for numeric values; defaults to 2.
   * SIRE requires exactly 3 for Tipo de Cambio (regex `^(?!0\.000)(\d\.\d{3})$`).
   */
  exportDecimals?: number;
}

interface BaseTableColumnMapping {
  sunatHeader?: string;
  dbColumn: string;
  displayLabel: string;
  dataType: SupportedDataType;
  description: string;
}

export interface SalesFieldMapping extends BaseSunatFieldMapping {
  tsField: keyof SalesInvoice;
}

export interface PurchaseFieldMapping extends BaseSunatFieldMapping {
  tsField: keyof PurchaseInvoice;
}

export interface SalesTableColumnMapping extends BaseTableColumnMapping {
  tsField: keyof SalesInvoice;
}

export interface PurchaseTableColumnMapping extends BaseTableColumnMapping {
  tsField: keyof PurchaseInvoice;
}

export type FieldMapping = SalesFieldMapping | PurchaseFieldMapping;

/**
 * Headers must match the official Excel byte for byte (accents, double spaces and all). Structure per Anexo 3 of RS
 * 112-2021/SUNAT.
 */
export const SALES_SUNAT_COLUMNS_MAPPING: readonly SalesFieldMapping[] = [
  {
    sunatHeader: 'RUC',
    tsField: 'ruc',
    dbColumn: 'ruc',
    displayLabel: 'RUC',
    dataType: 'string',
    description: 'RUC del contribuyente emisor (11 dígitos)'
  },
  {
    // TODO: SIRE defines this field as an alphanumeric "ID" up to 1500 chars. For now we map
    // businessName for compatibility; switch to a dedicated field once its semantics are defined (Task #7).
    sunatHeader: 'ID',
    tsField: 'businessName',
    dbColumn: 'business_name',
    displayLabel: 'ID',
    dataType: 'string',
    description: 'ID alfanumérico hasta 1500 chars (SIRE pos 2 — semántica pendiente)'
  },
  {
    sunatHeader: 'Periodo',
    tsField: 'period',
    dbColumn: 'period',
    displayLabel: 'Periodo',
    dataType: 'string',
    description: 'Tax period in YYYYMM format'
  },
  {
    sunatHeader: 'CAR SUNAT',
    tsField: 'sunatCorrelative',
    dbColumn: 'sunat_correlative',
    displayLabel: 'CAR SUNAT',
    dataType: 'string',
    description: 'Sequential correlative number assigned by SUNAT'
  },

  {
    sunatHeader: 'Fecha de emisión',
    tsField: 'issueDate',
    dbColumn: 'issue_date',
    displayLabel: 'Fecha de Emisión',
    dataType: 'date',
    description: 'Date when the voucher was issued'
  },
  {
    sunatHeader: 'Fecha Vcto/Pago',
    tsField: 'dueDate',
    dbColumn: 'due_date',
    displayLabel: 'Fecha Vcto/Pago',
    dataType: 'date',
    description: 'Due date or payment date'
  },
  {
    sunatHeader: 'Tipo CP/Doc.',
    tsField: 'voucherType',
    dbColumn: 'voucher_type',
    displayLabel: 'Tipo CP/Doc.',
    dataType: 'string',
    description: 'Type code of the payment voucher'
  },
  {
    sunatHeader: 'Serie del CDP',
    tsField: 'voucherSeries',
    dbColumn: 'voucher_series',
    displayLabel: 'Serie del CDP',
    dataType: 'string',
    description: 'Series identifier of the voucher'
  },
  {
    sunatHeader: 'Nro CP o Doc. Nro Inicial (Rango)',
    tsField: 'voucherNumber',
    dbColumn: 'voucher_number',
    displayLabel: 'Nro CP o Doc. Nro Inicial',
    dataType: 'string',
    description: 'Sequential number of the voucher or initial number in range'
  },
  {
    sunatHeader: 'Nro Final (Rango)',
    tsField: 'voucherEndNumber',
    dbColumn: 'voucher_end_number',
    displayLabel: 'Nro Final',
    dataType: 'string',
    description: 'Final number for voucher ranges'
  },

  {
    sunatHeader: 'Tipo Doc Identidad',
    tsField: 'customerDocType',
    dbColumn: 'customer_doc_type',
    displayLabel: 'Tipo Doc Identidad',
    dataType: 'string',
    description: 'Type of customer identification document'
  },
  {
    sunatHeader: 'Nro Doc Identidad',
    tsField: 'customerDocNumber',
    dbColumn: 'customer_doc_number',
    displayLabel: 'Nro Doc Identidad',
    dataType: 'string',
    description: 'Customer identification document number'
  },
  {
    sunatHeader: 'Apellidos Nombres/ Razon  Social',
    tsField: 'customerName',
    dbColumn: 'customer_name',
    displayLabel: 'Apellidos Nombres/ Razón Social',
    dataType: 'string',
    description: 'Nombre o razón social del cliente (SIRE: sin tilde y con doble espacio en header)'
  },

  {
    sunatHeader: 'Valor Facturado Exportación',
    tsField: 'exportValue',
    dbColumn: 'export_value',
    displayLabel: 'Valor Facturado Exportación',
    dataType: 'float',
    description: 'Billed export value'
  },

  {
    sunatHeader: 'BI Gravada',
    tsField: 'taxableBase',
    dbColumn: 'taxable_base',
    displayLabel: 'BI Gravada',
    dataType: 'float',
    description: 'Taxable base amount subject to VAT'
  },
  {
    sunatHeader: 'Dscto BI',
    tsField: 'taxableBaseDiscount',
    dbColumn: 'taxable_base_discount',
    displayLabel: 'Dscto BI',
    dataType: 'float',
    description: 'Discount on taxable base'
  },
  {
    sunatHeader: 'IGV / IPM DG',
    tsField: 'vatAmount',
    dbColumn: 'vat_amount',
    displayLabel: 'IGV / IPM DG',
    dataType: 'float',
    description: 'IGV / IPM (Destinado a operaciones Gravadas)'
  },
  {
    sunatHeader: 'Dscto IGV / IPM',
    tsField: 'vatDiscount',
    dbColumn: 'vat_discount',
    displayLabel: 'Dscto IGV / IPM',
    dataType: 'float',
    description: 'Discount on VAT amount'
  },
  {
    sunatHeader: 'Mto Exonerado',
    tsField: 'exemptAmount',
    dbColumn: 'exempt_amount',
    displayLabel: 'Mto Exonerado',
    dataType: 'float',
    description: 'Exempt amount'
  },
  {
    sunatHeader: 'Mto Inafecto',
    tsField: 'unaffectedAmount',
    dbColumn: 'unaffected_amount',
    displayLabel: 'Mto Inafecto',
    dataType: 'float',
    description: 'Unaffected amount'
  },

  {
    sunatHeader: 'ISC',
    tsField: 'selectiveConsumptionTax',
    dbColumn: 'selective_consumption_tax',
    displayLabel: 'ISC',
    dataType: 'float',
    description: 'Selective Consumption Tax amount'
  },
  {
    sunatHeader: 'BI Grav IVAP',
    tsField: 'riceVatBase',
    dbColumn: 'rice_vat_base',
    displayLabel: 'BI Grav IVAP',
    dataType: 'float',
    description: 'Rice VAT taxable base'
  },
  {
    sunatHeader: 'IVAP',
    tsField: 'riceVat',
    dbColumn: 'rice_vat',
    displayLabel: 'IVAP',
    dataType: 'float',
    description: 'Hulled Rice Sales Tax'
  },
  {
    sunatHeader: 'ICBPER',
    tsField: 'plasticBagTax',
    dbColumn: 'plastic_bag_tax',
    displayLabel: 'ICBPER',
    dataType: 'float',
    description: 'Plastic Bag Consumption Tax'
  },
  {
    sunatHeader: 'Otros Tributos',
    tsField: 'otherTaxes',
    dbColumn: 'other_taxes',
    displayLabel: 'Otros Tributos',
    dataType: 'float',
    description: 'Sum of other applicable taxes'
  },

  {
    sunatHeader: 'Total CP',
    tsField: 'totalAmount',
    dbColumn: 'total_amount',
    displayLabel: 'Total CP',
    dataType: 'float',
    description: 'Total voucher amount including all taxes'
  },

  {
    sunatHeader: 'Moneda',
    tsField: 'currency',
    dbColumn: 'currency',
    displayLabel: 'Moneda',
    dataType: 'string',
    description: 'Currency code'
  },
  {
    sunatHeader: 'Tipo de Cambio',
    tsField: 'exchangeRate',
    dbColumn: 'exchange_rate',
    displayLabel: 'Tipo de Cambio',
    dataType: 'float',
    description: 'Tipo de cambio aplicado (1 entero + hasta 3 decimales)',
    exportDecimals: 3
  },

  {
    sunatHeader: 'Fecha Emision Doc Modificado',
    tsField: 'modifiedVoucherDate',
    dbColumn: 'modified_voucher_date',
    displayLabel: 'Fecha Emisión Doc Modificado',
    dataType: 'date',
    description: 'Fecha de emisión del doc modificado (SIRE: header sin tilde en "Emision")'
  },
  {
    sunatHeader: 'Tipo CP Modificado',
    tsField: 'modifiedVoucherType',
    dbColumn: 'modified_voucher_type',
    displayLabel: 'Tipo CP Modificado',
    dataType: 'string',
    description: 'Type of the voucher being modified'
  },
  {
    sunatHeader: 'Serie CP Modificado',
    tsField: 'modifiedVoucherSeries',
    dbColumn: 'modified_voucher_series',
    displayLabel: 'Serie CP Modificado',
    dataType: 'string',
    description: 'Series of the voucher being modified'
  },
  {
    sunatHeader: 'Nro CP Modificado',
    tsField: 'modifiedVoucherNumber',
    dbColumn: 'modified_voucher_number',
    displayLabel: 'Nro CP Modificado',
    dataType: 'string',
    description: 'Number of the voucher being modified'
  },

  {
    sunatHeader: 'ID Proyecto Operadores Atribución',
    tsField: 'attributionProjectId',
    dbColumn: 'attribution_project_id',
    displayLabel: 'ID Proyecto Operadores Atribución',
    dataType: 'string',
    description: 'ID del proyecto de operadores de atribución'
  },

  // CLU1..CLU17: free-use fields (pos 34-50).
  // The classic PLE fields (Tipo de Nota, Est. Comp, Valor FOB Embarcado, Valor OP Gratuitas,
  // Tipo Operación, DAM/CP) are not part of the SIRE RVIE structure: they stay in the
  // SunatSalesFields type for compatibility but are not exported.
  ...Array.from({ length: 17 }, (_, i) => {
    const n = i + 1;
    return {
      sunatHeader: `CLU${n}`,
      tsField: `freeUseField${n}` as keyof SalesInvoice,
      dbColumn: `free_use_field_${n}`,
      displayLabel: `CLU${n}`,
      dataType: 'string' as const,
      description: `Campo de libre uso ${n} (hasta 200 chars)`
    };
  })
] as const;

/** SUNAT headers are case-sensitive and must match the official format exactly. */
export const PURCHASE_SUNAT_COLUMNS_MAPPING: readonly PurchaseFieldMapping[] = [
  {
    sunatHeader: 'RUC',
    tsField: 'ruc',
    dbColumn: 'ruc',
    displayLabel: 'RUC',
    dataType: 'string',
    description: 'RUC - Registro Único del Contribuyente (11 digits)'
  },
  {
    sunatHeader: 'Apellidos y Nombres o Razón social',
    tsField: 'businessName',
    dbColumn: 'business_name',
    displayLabel: 'Razón Social',
    dataType: 'string',
    description: 'Legal business name of the buyer'
  },
  {
    sunatHeader: 'Periodo',
    tsField: 'period',
    dbColumn: 'period',
    displayLabel: 'Periodo',
    dataType: 'string',
    description: 'Tax period in YYYYMM format'
  },
  {
    sunatHeader: 'CAR SUNAT',
    tsField: 'sunatCorrelative',
    dbColumn: 'sunat_correlative',
    displayLabel: 'CAR SUNAT',
    dataType: 'string',
    description: 'Sequential correlative number assigned by SUNAT'
  },

  {
    sunatHeader: 'Fecha de emisión',
    tsField: 'issueDate',
    dbColumn: 'issue_date',
    displayLabel: 'Fecha de Emisión',
    dataType: 'date',
    description: 'Date when the voucher was issued'
  },
  {
    sunatHeader: 'Fecha Vcto/Pago',
    tsField: 'dueDate',
    dbColumn: 'due_date',
    displayLabel: 'Fecha Vcto/Pago',
    dataType: 'date',
    description: 'Payment due date'
  },
  {
    sunatHeader: 'Tipo CP/Doc.',
    tsField: 'voucherType',
    dbColumn: 'voucher_type',
    displayLabel: 'Tipo CP/Doc.',
    dataType: 'string',
    description: 'Type code of the payment voucher'
  },
  {
    sunatHeader: 'Serie del CDP',
    tsField: 'voucherSeries',
    dbColumn: 'voucher_series',
    displayLabel: 'Serie del CDP',
    dataType: 'string',
    description: 'Series identifier of the voucher'
  },
  {
    sunatHeader: 'Año',
    tsField: 'customsYear',
    dbColumn: 'customs_year',
    displayLabel: 'Año',
    dataType: 'string',
    description: 'Year of customs declaration (DUA/DSI)'
  },
  {
    sunatHeader: 'Nro CP o Doc. Nro Inicial (Rango)',
    tsField: 'voucherNumberStart',
    dbColumn: 'voucher_number_start',
    displayLabel: 'Nro Inicial',
    dataType: 'string',
    description: 'Starting voucher number'
  },
  {
    sunatHeader: 'Nro Final (Rango)',
    tsField: 'voucherNumberEnd',
    dbColumn: 'voucher_number_end',
    displayLabel: 'Nro Final',
    dataType: 'string',
    description: 'Ending voucher number (for ranges)'
  },

  {
    sunatHeader: 'Tipo Doc Identidad',
    tsField: 'supplierDocType',
    dbColumn: 'supplier_doc_type',
    displayLabel: 'Tipo Doc Identidad',
    dataType: 'string',
    description: 'Type of supplier identification document'
  },
  {
    sunatHeader: 'Nro Doc Identidad',
    tsField: 'supplierDocNumber',
    dbColumn: 'supplier_doc_number',
    displayLabel: 'Nro Doc Identidad',
    dataType: 'string',
    description: 'Supplier identification document number'
  },
  {
    sunatHeader: 'Apellidos Nombres/ Razón  Social',
    tsField: 'supplierName',
    dbColumn: 'supplier_name',
    displayLabel: 'Razón Social del Proveedor',
    dataType: 'string',
    description: 'Supplier full name or business name'
  },

  {
    sunatHeader: 'BI Gravado DG',
    tsField: 'taxableBaseTaxed',
    dbColumn: 'taxable_base_taxed',
    displayLabel: 'BI Gravado DG',
    dataType: 'float',
    description: 'Taxable base allocated to taxed operations with right to tax credit'
  },
  {
    sunatHeader: 'IGV / IPM DG',
    tsField: 'vatAmountTaxed',
    dbColumn: 'vat_amount_taxed',
    displayLabel: 'IGV / IPM DG',
    dataType: 'float',
    description: 'VAT amount for taxed operations with right to tax credit'
  },
  {
    sunatHeader: 'BI Gravado DGNG',
    tsField: 'taxableBaseMixed',
    dbColumn: 'taxable_base_mixed',
    displayLabel: 'BI Gravado DGNG',
    dataType: 'float',
    description: 'Taxable base for mixed operations (taxed and untaxed) without full tax credit'
  },
  {
    sunatHeader: 'IGV / IPM DGNG',
    tsField: 'vatAmountMixed',
    dbColumn: 'vat_amount_mixed',
    displayLabel: 'IGV / IPM DGNG',
    dataType: 'float',
    description: 'VAT amount for mixed operations without full tax credit'
  },
  {
    sunatHeader: 'BI Gravado DNG',
    tsField: 'taxableBaseUntaxed',
    dbColumn: 'taxable_base_untaxed',
    displayLabel: 'BI Gravado DNG',
    dataType: 'float',
    description: 'Taxable base for untaxed operations without right to tax credit'
  },
  {
    sunatHeader: 'IGV / IPM DNG',
    tsField: 'vatAmountUntaxed',
    dbColumn: 'vat_amount_untaxed',
    displayLabel: 'IGV / IPM DNG',
    dataType: 'float',
    description: 'VAT amount for untaxed operations without right to tax credit'
  },

  {
    sunatHeader: 'Valor Adq. NG',
    tsField: 'nonTaxableValue',
    dbColumn: 'non_taxable_value',
    displayLabel: 'Valor Adq. NG',
    dataType: 'float',
    description: 'Value of non-taxable acquisitions'
  },
  {
    sunatHeader: 'ISC',
    tsField: 'selectiveConsumptionTax',
    dbColumn: 'selective_consumption_tax',
    displayLabel: 'ISC',
    dataType: 'float',
    description: 'Selective Consumption Tax (ISC) amount'
  },
  {
    sunatHeader: 'ICBPER',
    tsField: 'plasticBagTax',
    dbColumn: 'plastic_bag_tax',
    displayLabel: 'ICBPER',
    dataType: 'float',
    description: 'Single-use Plastic Bag Consumption Tax'
  },
  {
    sunatHeader: 'Otros Trib/ Cargos',
    tsField: 'otherTaxes',
    dbColumn: 'other_taxes',
    displayLabel: 'Otros Tributos/Cargos',
    dataType: 'float',
    description: 'Sum of other applicable taxes and charges'
  },
  {
    sunatHeader: 'Total CP',
    tsField: 'totalAmount',
    dbColumn: 'total_amount',
    displayLabel: 'Total CP',
    dataType: 'float',
    description: 'Total voucher amount including all taxes'
  },

  {
    sunatHeader: 'Moneda',
    tsField: 'currency',
    dbColumn: 'currency',
    displayLabel: 'Moneda',
    dataType: 'string',
    description: 'Currency code (PEN=Peruvian Sol, USD=US Dollar)'
  },
  {
    sunatHeader: 'Tipo de Cambio',
    tsField: 'exchangeRate',
    dbColumn: 'exchange_rate',
    displayLabel: 'Tipo de Cambio',
    dataType: 'float',
    description: 'Exchange rate applied (for foreign currency transactions)',
    exportDecimals: 3
  },

  {
    sunatHeader: 'Fecha Emisión Doc Modificado',
    tsField: 'modifiedVoucherDate',
    dbColumn: 'modified_voucher_date',
    displayLabel: 'Fecha Emisión Doc Modificado',
    dataType: 'date',
    description: 'Issue date of the voucher being modified'
  },
  {
    sunatHeader: 'Tipo CP Modificado',
    tsField: 'modifiedVoucherType',
    dbColumn: 'modified_voucher_type',
    displayLabel: 'Tipo CP Modificado',
    dataType: 'string',
    description: 'Type of the voucher being modified'
  },
  {
    sunatHeader: 'Serie CP Modificado',
    tsField: 'modifiedVoucherSeries',
    dbColumn: 'modified_voucher_series',
    displayLabel: 'Serie CP Modificado',
    dataType: 'string',
    description: 'Series of the voucher being modified'
  },
  {
    sunatHeader: 'COD. DAM O DSI',
    tsField: 'damCode',
    dbColumn: 'dam_code',
    displayLabel: 'Cód. DAM/DSI',
    dataType: 'string',
    description: 'Customs declaration code (DAM or DSI)'
  },
  {
    sunatHeader: 'Nro CP Modificado',
    tsField: 'modifiedVoucherNumber',
    dbColumn: 'modified_voucher_number',
    displayLabel: 'Nro CP Modificado',
    dataType: 'string',
    description: 'Number of the voucher being modified'
  },

  {
    sunatHeader: 'Clasif de Bss y Sss',
    tsField: 'goodsServicesClass',
    dbColumn: 'goods_services_class',
    displayLabel: 'Clasif. de Bienes y Servicios',
    dataType: 'string',
    description: 'Goods and services classification'
  },
  {
    sunatHeader: 'ID Proyecto Operadores/Participes',
    tsField: 'operatorsProjectId',
    dbColumn: 'operators_project_id',
    displayLabel: 'ID Proyecto Operadores/Participes',
    dataType: 'string',
    description: 'ID del proyecto de operadores/partícipes'
  },
  {
    sunatHeader: 'PorcPart',
    tsField: 'participationPercentage',
    dbColumn: 'participation_percentage',
    displayLabel: 'Porc. Participación',
    dataType: 'float',
    description: 'Participation percentage'
  },
  {
    sunatHeader: 'IMB',
    tsField: 'municipalBingoTax',
    dbColumn: 'municipal_bingo_tax',
    displayLabel: 'IMB',
    dataType: 'string',
    description: 'Municipal bingo tax indicator'
  },
  {
    sunatHeader: 'CAR Orig',
    tsField: 'carExportImportIndicator',
    dbColumn: 'car_export_import_indicator',
    displayLabel: 'CAR Orig',
    dataType: 'string',
    description: 'CAR original (referencia a comprobante original cuando se trata de NC/ND)'
  },
  // SIRE pos 38-41: SUNAT fills these in automatically from the propuesta. In TXT (no header)
  // they go out as empty cells. In CSV (internal use) we use descriptive placeholders so the
  // parser does not deduplicate columns with an empty header.
  {
    sunatHeader: 'SIRE_AUTO_38',
    tsField: 'detraction',
    dbColumn: 'detraction',
    displayLabel: '(SUNAT pos 38)',
    dataType: 'string',
    description: 'SIRE pos 38 — completado por SUNAT automáticamente',
    sireAutoFilled: true
  },
  {
    sunatHeader: 'SIRE_AUTO_39',
    tsField: 'noteType',
    dbColumn: 'note_type',
    displayLabel: '(SUNAT pos 39)',
    dataType: 'string',
    description: 'SIRE pos 39 — completado por SUNAT automáticamente',
    sireAutoFilled: true
  },
  {
    sunatHeader: 'SIRE_AUTO_40',
    tsField: 'voucherStatus',
    dbColumn: 'voucher_status',
    displayLabel: '(SUNAT pos 40)',
    dataType: 'string',
    description: 'SIRE pos 40 — completado por SUNAT automáticamente',
    sireAutoFilled: true
  },
  {
    sunatHeader: 'SIRE_AUTO_41',
    tsField: 'inconsistencyIndicator',
    dbColumn: 'inconsistency_indicator',
    displayLabel: '(SUNAT pos 41)',
    dataType: 'string',
    description: 'SIRE pos 41 — completado por SUNAT automáticamente',
    sireAutoFilled: true
  },

  ...Array.from({ length: 39 }, (_, i) => {
    const num = i + 1;
    return {
      sunatHeader: `CLU${num}`,
      tsField: `freeUseField${num}` as keyof PurchaseInvoice,
      dbColumn: `free_use_field${num}`,
      displayLabel: `Campo de Libre Uso ${num}`,
      dataType: 'string' as const,
      description: `Campo de Libre Uso ${num} para datos personalizados`
    } as PurchaseFieldMapping;
  })
] as const;

export const SALES_TABLE_COLUMNS_MAPPING: readonly SalesTableColumnMapping[] = [
  ...SALES_SUNAT_COLUMNS_MAPPING.map(
    (field) =>
      ({
        sunatHeader: field.sunatHeader,
        tsField: field.tsField,
        dbColumn: field.dbColumn,
        displayLabel: field.displayLabel,
        dataType: field.dataType,
        description: field.description
      }) as SalesTableColumnMapping
  ),

  {
    tsField: 'vatPercentage',
    dbColumn: 'vat_percentage',
    displayLabel: '% IGV',
    dataType: 'float',
    description: 'Calculated VAT percentage (IGV/Base Imponible * 100)'
  }
] as const;

export const PURCHASE_TABLE_COLUMNS_MAPPING: readonly PurchaseTableColumnMapping[] = [
  ...PURCHASE_SUNAT_COLUMNS_MAPPING.map(
    (field) =>
      ({
        sunatHeader: field.sunatHeader,
        tsField: field.tsField,
        dbColumn: field.dbColumn,
        displayLabel: field.displayLabel,
        dataType: field.dataType,
        description: field.description
      }) as PurchaseTableColumnMapping
  ),

  {
    tsField: 'vatPercentage',
    dbColumn: 'vat_percentage',
    displayLabel: '% IGV',
    dataType: 'float',
    description: 'Calculated VAT percentage (IGV/Base Imponible * 100)'
  }
] as const;

export type CreatableSalesInvoice = SunatSalesFields & CalculatedFields;

export type CreatablePurchaseInvoice = SunatPurchaseFields & CalculatedFields;

export type UpdatableSalesFields = keyof CreatableSalesInvoice;

export type UpdatablePurchaseFields = keyof CreatablePurchaseInvoice;

export const SALES_ALLOWED_FIELDS: ReadonlyArray<UpdatableSalesFields> = SALES_TABLE_COLUMNS_MAPPING.map(
  (m) => m.tsField
) as ReadonlyArray<UpdatableSalesFields>;

export const PURCHASE_ALLOWED_FIELDS: ReadonlyArray<UpdatablePurchaseFields> = PURCHASE_TABLE_COLUMNS_MAPPING.map(
  (m) => m.tsField
) as ReadonlyArray<UpdatablePurchaseFields>;

export const SALES_TOTAL_FIELDS: readonly (keyof SalesInvoice)[] = [
  'exportValue',
  'taxableBase',
  'taxableBaseDiscount',
  'vatAmount',
  'vatDiscount',
  'exemptAmount',
  'unaffectedAmount',
  'selectiveConsumptionTax',
  'riceVatBase',
  'riceVat',
  'plasticBagTax',
  'otherTaxes',
  'totalAmount'
];

export const PURCHASE_TOTAL_FIELDS: readonly (keyof PurchaseInvoice)[] = [
  'taxableBaseTaxed',
  'vatAmountTaxed',
  'taxableBaseMixed',
  'vatAmountMixed',
  'taxableBaseUntaxed',
  'vatAmountUntaxed',
  'nonTaxableValue',
  'selectiveConsumptionTax',
  'plasticBagTax',
  'otherTaxes',
  'totalAmount'
];
