export interface CalculatedFields {
  vatPercentage?: number | null;
}

export interface SunatSalesFields {
  /** 11 digits */
  ruc: string | null;

  businessName: string | null;

  /** YYYYMM */
  period: string | null;

  sunatCorrelative: string | null;

  issueDate: string | null;

  dueDate: string | null;

  voucherType: string | null;

  voucherSeries: string | null;

  voucherNumber: string | null;

  voucherEndNumber: string | null;

  customerDocType: string | null;

  customerDocNumber: string | null;

  customerName: string | null;

  exportValue: number | null;

  taxableBase: number | null;

  taxableBaseDiscount: number | null;

  vatAmount: number | null;

  vatDiscount: number | null;

  exemptAmount: number | null;

  unaffectedAmount: number | null;

  selectiveConsumptionTax: number | null;

  riceVatBase: number | null;

  riceVat: number | null;

  plasticBagTax: number | null;

  otherTaxes: number | null;

  totalAmount: number | null;

  /** PEN or USD */
  currency: string | null;

  exchangeRate: number | null;

  modifiedVoucherDate: string | null;

  modifiedVoucherType: string | null;

  modifiedVoucherSeries: string | null;

  modifiedVoucherNumber: string | null;

  attributionProjectId: string | null;

  noteType: string | null;

  voucherStatus: string | null;

  fobShippedValue: number | null;

  freeOperationsValue: number | null;

  operationType: string | null;

  damCp: string | null;

  freeUseField: string | null;

  // CLU1-CLU17: RVIE positions 34 to 50
  freeUseField1: string | null;
  freeUseField2: string | null;
  freeUseField3: string | null;
  freeUseField4: string | null;
  freeUseField5: string | null;
  freeUseField6: string | null;
  freeUseField7: string | null;
  freeUseField8: string | null;
  freeUseField9: string | null;
  freeUseField10: string | null;
  freeUseField11: string | null;
  freeUseField12: string | null;
  freeUseField13: string | null;
  freeUseField14: string | null;
  freeUseField15: string | null;
  freeUseField16: string | null;
  freeUseField17: string | null;
}

export interface SunatPurchaseFields {
  /** 11 digits */
  ruc: string | null;

  businessName: string | null;

  /** YYYYMM */
  period: string | null;

  sunatCorrelative: string | null;

  issueDate: string | null;

  dueDate: string | null;

  voucherType: string | null;

  voucherSeries: string | null;

  customsYear: string | null;

  voucherNumberStart: string | null;

  voucherNumberEnd: string | null;

  supplierDocType: string | null;

  supplierDocNumber: string | null;

  supplierName: string | null;

  taxableBaseTaxed: number | null;

  vatAmountTaxed: number | null;

  taxableBaseMixed: number | null;

  vatAmountMixed: number | null;

  taxableBaseUntaxed: number | null;

  vatAmountUntaxed: number | null;

  nonTaxableValue: number | null;

  selectiveConsumptionTax: number | null;

  plasticBagTax: number | null;

  otherTaxes: number | null;

  totalAmount: number | null;

  /** PEN or USD */
  currency: string | null;

  exchangeRate: number | null;

  modifiedVoucherDate: string | null;

  modifiedVoucherType: string | null;

  modifiedVoucherSeries: string | null;

  damCode: string | null;

  modifiedVoucherNumber: string | null;

  goodsServicesClass: string | null;

  operatorsProjectId: string | null;

  participationPercentage: number | null;

  municipalBingoTax: string | null;

  carExportImportIndicator: string | null;

  detraction: string | null;

  noteType: string | null;

  voucherStatus: string | null;

  inconsistencyIndicator: string | null;

  freeUseField1: string | null;

  freeUseField2: string | null;

  freeUseField3: string | null;

  freeUseField4: string | null;

  freeUseField5: string | null;

  freeUseField6: string | null;

  freeUseField7: string | null;

  freeUseField8: string | null;

  freeUseField9: string | null;

  freeUseField10: string | null;

  freeUseField11: string | null;

  freeUseField12: string | null;

  freeUseField13: string | null;

  freeUseField14: string | null;

  freeUseField15: string | null;

  freeUseField16: string | null;

  freeUseField17: string | null;

  freeUseField18: string | null;

  freeUseField19: string | null;

  freeUseField20: string | null;

  freeUseField21: string | null;

  freeUseField22: string | null;

  freeUseField23: string | null;

  freeUseField24: string | null;

  freeUseField25: string | null;

  freeUseField26: string | null;

  freeUseField27: string | null;

  freeUseField28: string | null;

  freeUseField29: string | null;

  freeUseField30: string | null;

  freeUseField31: string | null;

  freeUseField32: string | null;

  freeUseField33: string | null;

  freeUseField34: string | null;

  freeUseField35: string | null;

  freeUseField36: string | null;

  freeUseField37: string | null;

  freeUseField38: string | null;

  freeUseField39: string | null;
}
