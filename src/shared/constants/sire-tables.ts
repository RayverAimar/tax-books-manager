/**
 * Official SIRE tables, Anexo 1 RS 112-2021/SUNAT (verified 2026-05-12).
 * PVSIRE rejects the file on any code outside these tables.
 */

export const SIRE_DOC_TYPES = {
  '0': 'Doc. trib. no domiciliado sin RUC',
  '1': 'DNI',
  '4': 'Carnet de extranjería',
  '6': 'RUC',
  '7': 'Pasaporte',
  A: 'Cédula diplomática de identidad',
  B: 'Doc. identidad país residencia no domiciliado',
  C: 'TIN — Doc. trib. PP.NN',
  D: 'IN — Doc. trib. PP.JJ',
  E: 'TAM — Tarjeta andina de migración',
  F: 'PTP — Permiso temporal de permanencia'
} as const;

export type SireDocType = keyof typeof SIRE_DOC_TYPES;

/** LO = length, T = type (A = alphanumeric, N = numeric), L = fixed|variable, M = modulo 11 */
export interface SireDocTypeRule {
  length: number;
  type: 'A' | 'N';
  fixed: boolean;
  mod11: boolean;
}

export const SIRE_DOC_TYPE_RULES: Record<string, SireDocTypeRule> = {
  '0': { length: 15, type: 'A', fixed: false, mod11: false },
  '1': { length: 8, type: 'N', fixed: true, mod11: false },
  '4': { length: 12, type: 'A', fixed: false, mod11: false },
  '6': { length: 11, type: 'N', fixed: true, mod11: true },
  '7': { length: 12, type: 'A', fixed: false, mod11: false },
  A: { length: 15, type: 'N', fixed: true, mod11: false },
  B: { length: 15, type: 'A', fixed: false, mod11: false },
  C: { length: 15, type: 'A', fixed: false, mod11: false },
  D: { length: 15, type: 'A', fixed: false, mod11: false },
  E: { length: 15, type: 'A', fixed: false, mod11: false },
  F: { length: 15, type: 'A', fixed: false, mod11: false }
};

/**
 * ISO 4217 subset of the currencies most used in Peru. The official table has ~180;
 * any 3-letter code is accepted and this list only drives warnings (not hard errors).
 */
export const SIRE_COMMON_CURRENCIES = new Set([
  'PEN', // Soles
  'USD', // US Dollar
  'EUR', // Euro
  'BRL', // Brazil
  'CLP', // Chile
  'COP', // Colombia
  'ARS', // Argentina
  'BOB', // Bolivia
  'CAD', // Canada
  'CHF', // Switzerland
  'CNY', // China
  'GBP', // United Kingdom
  'JPY', // Japan
  'MXN', // Mexico
  'XDR' // IMF SDR
]);

/** Extract of Tabla 3: the codes used in RVIE and RCE. */
export const SIRE_VOUCHER_TYPES = {
  '00': 'Otros',
  '01': 'Factura',
  '02': 'Recibo por honorarios',
  '03': 'Boleta de venta',
  '04': 'Liquidación de compra',
  '05': 'Boleto de transporte aéreo (BME)',
  '06': 'Carta de porte aéreo',
  '07': 'Nota de crédito',
  '08': 'Nota de débito',
  '09': 'Guía de remisión',
  '10': 'Recibo por arrendamiento',
  '11': 'Póliza emitida por agentes de bolsa',
  '12': 'Ticket o cinta emitido por máquina registradora',
  '13': 'Documento emitido por bancos / financieras',
  '14': 'Recibo por servicios públicos (luz, agua, telefonía)',
  '15': 'Boleto emitido por servicio de transporte público urbano',
  '16': 'Boleto de viaje terrestre',
  '18': 'Documentos emitidos por AFP',
  '19': 'Boleto numerado emitido por espectáculos públicos',
  '21': 'Conocimiento de embarque por transporte marítimo',
  '22': 'Comprobante por compra de oro al productor',
  '23': 'Pólizas de adjudicación',
  '24': 'Certificado de pago de regalías minera',
  '25': 'Documento por venta de bienes nave / aeronave',
  '26': 'Boletos por servicios de telefonía pública',
  '27': 'Seguros y reaseguros',
  '28': 'Tasas y derechos administrativos',
  '29': 'Documentos emitidos por COFOPRI',
  '30': 'Documentos emitidos por edificación de unidades inmobiliarias',
  '31': 'Guía de remisión transportista',
  '32': 'Documentos por venta de bienes terminados de tránsito',
  '34': 'Documentos por servicio de salud público',
  '35': 'Recibo por servicio bajo régimen de PYME',
  '36': 'Documentos por operaciones bancarias',
  '37': 'Documentos por operaciones de comercio exterior',
  '40': 'Comprobante de Percepción',
  '41': 'Comprobante de Percepción Venta Interna',
  '42': 'Documento del operador / Atribución',
  '43': 'Boleto único cuya emisión es por el operador',
  '45': 'Documentos autorizados por SUNAT',
  '48': 'Comprobante de operaciones — Ley N° 29972',
  '50': 'DAM (Declaración Aduanera de Mercancías)',
  '52': 'Declaración Simplificada de Importación (DSI)',
  '53': 'Declaraciones únicas — exportación',
  '54': 'Otros documentos por importación',
  '55': 'BVME para transporte ferroviario de pasajeros',
  '56': 'Comprobante de pago SEAE (Sistema Especial Anticipado de Exportación)',
  '87': 'Nota de crédito especial',
  '88': 'Nota de débito especial',
  '91': 'Comprobante de no domiciliado'
} as const;

export type SireVoucherType = keyof typeof SIRE_VOUCHER_TYPES;

export const SIRE_FIELD_RULES = {
  /** Forbidden characters in free-text cells. dd/mm/yyyy dates are the exception. */
  PROHIBITED_CHARS: ['|', '/', '\\'] as const,
  DATE_PATTERN: /^\d{2}\/\d{2}\/\d{4}$/,
  /** Max numeric length: up to 12 integer digits + 2 decimals (no commas) */
  MAX_NUMERIC_DIGITS_INT: 12,
  MAX_NUMERIC_DIGITS_DEC: 2,
  /** Tipo de cambio: 1 integer digit + 3 decimals */
  EXCHANGE_RATE_INT: 1,
  EXCHANGE_RATE_DEC: 3,
  /** Tolerance for arithmetic coherence checks (céntimos) */
  ARITHMETIC_TOLERANCE: 0.05
} as const;

/**
 * Max lengths per field (from the official Excel, Anexo 3 / Anexo 11). Keys are registry tsFields; a field not listed
 * is not length-checked.
 */
export const SIRE_FIELD_MAX_LENGTH: Record<string, number> = {
  // RUC: exactly 11
  ruc: 11,
  // Record ID: up to 1500
  businessName: 1500,
  // Period: exactly 6
  period: 6,
  // CAR SUNAT: up to 40 (lax validation)
  sunatCorrelative: 40,
  // Dates: 10 chars (dd/mm/yyyy)
  issueDate: 10,
  dueDate: 10,
  modifiedVoucherDate: 10,
  // Tipo CP/Doc: 2 chars
  voucherType: 2,
  modifiedVoucherType: 2,
  // Serie: up to 20
  voucherSeries: 20,
  modifiedVoucherSeries: 20,
  // Año (DAM/DSI): 4 chars
  customsYear: 4,
  // Nro CP: up to 20
  voucherNumber: 20,
  voucherNumberStart: 20,
  voucherNumberEnd: 20,
  modifiedVoucherNumber: 20,
  // Tipo Doc Identidad: exactly 1
  customerDocType: 1,
  supplierDocType: 1,
  // Nro Doc Identidad: up to 15
  customerDocNumber: 15,
  supplierDocNumber: 15,
  // Apellidos / Razón Social: up to 1500
  customerName: 1500,
  supplierName: 1500,
  // Moneda: 3 chars
  currency: 3,
  // Atribución / Operadores: up to 50
  attributionProjectId: 50,
  operatorsProjectId: 50,
  // COD. DAM O DSI: 3
  damCode: 3,
  // Clasificación Bss y Sss: 1
  goodsServicesClass: 1,
  // PorcPart: up to 2 integer digits + 2 decimals
  participationPercentage: 5,
  // CAR Orig: up to 40
  carExportImportIndicator: 40,
  // CLU (free use): up to 200, applies to freeUseField1..freeUseField39
  ...Object.fromEntries(Array.from({ length: 39 }, (_, i) => [`freeUseField${i + 1}`, 200]))
};
