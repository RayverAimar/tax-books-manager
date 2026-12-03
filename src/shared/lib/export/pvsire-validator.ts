import {
  PVSIRE_VOUCHER_TYPES_RVIE,
  PVSIRE_VOUCHER_TYPES_INCLUIDOS,
  PVSIRE_VOUCHER_RULES,
  PVSIRE_DOC_IDENT_RULES,
  PVSIRE_DOC_IDENT_TYPES,
  PVSIRE_CURRENCY_CODES,
  PVSIRE_SERIE_PATTERNS,
  PVSIRE_REGEX,
  PVSIRE_ERROR_CODES,
  PVSIRE_AMOUNT_ERROR_CODES,
  PVSIRE_VOUCHER_CODES,
  PVSIRE_TIPO_CP_NOTA_CREDITO,
  PVSIRE_TIPO_CP_NC_BASICA,
  PVSIRE_TIPO_CP_SERVICIO_PUB,
  PVSIRE_RCE_ERROR_CODES,
  PVSIRE_RCE_TIPOS_PROHIBIDOS,
  PVSIRE_RCE_TIPOS_REQUIEREN_DAM,
  PVSIRE_CLASIF_BSS_VALIDOS
} from '@/shared/constants/pvsire-rules';
import {
  PVSIRE_RCE_COMPROBANTES,
  PVSIRE_RCE_TIPOS_CON_ANIO,
  PVSIRE_RCE_TIPOS_NUMCP_NUMERICO,
  PVSIRE_RCE_MONEDAS,
  PVSIRE_RCE_DOC_IDENTIDAD
} from '@/shared/constants/pvsire-rce-rules';
import {
  PVSIRE_RCE_PATER_NEGATIVO,
  PVSIRE_RCE_PATER_POSITIVO,
  PVSIRE_RCE_PATER_MONTO,
  PVSIRE_RCE_TIPO_CP_NEGATIVO,
  PVSIRE_RCE_TIPO_CP_POSNEG,
  PVSIRE_RCE_TIPO_CP_MYPE,
  PVSIRE_RCE_TIPO_CP_NOTAS,
  PVSIRE_RCE_MOD_ERROR_CODES
} from '@/shared/constants/pvsire-rules';
import { CompanyValidation } from '@/core/domain/entities/company.entity';

const E = { ...PVSIRE_ERROR_CODES, ...PVSIRE_AMOUNT_ERROR_CODES };
const ERCE = PVSIRE_RCE_ERROR_CODES;

export function isNullOrEmpty(s: string | null | undefined): boolean {
  return s === null || s === undefined || s === '';
}

export function isValidDate(date: string): boolean {
  if (!PVSIRE_REGEX.FECHA_DDMMYYYY.test(date)) return false;
  const parts = date.split(/[- /.]/);
  if (parts.length !== 3) return false;
  const [d, m, y] = parts.map((p) => parseInt(p, 10));
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidRucMod11(ruc: string): boolean {
  return CompanyValidation.isValidRuc(ruc);
}

export function validaExpresion(value: string, patternKey: string): boolean {
  const re = PVSIRE_SERIE_PATTERNS[patternKey];
  if (!re) return false;
  return re.test(value);
}

export function validarDecimales(numero: string | null, tipoNumerico: number): boolean {
  if (isNullOrEmpty(numero)) return false;
  const patterns: Record<number, RegExp> = {
    1: /^-?\d{1,12}\.\d{1,2}$/,
    2: /^-\d{1,12}(\.\d{1,2})?$/,
    3: /^\d{1,12}(\.\d{1,2})?$/,
    4: /^\d{1}(\.\d{1,3})?$/,
    5: /^-?\d{1,12}(\.\d{1,2})?$/
  };
  const re = patterns[tipoNumerico];
  if (!re) return false;
  return re.test(numero!);
}

export function validarFormatoTipoCambio(tipoCambio: string): number {
  if (!/^-?\d+(\.\d+)?$/.test(tipoCambio)) return E.REGEX_FALLA;
  const abs = tipoCambio.replace(/^-/, '');
  const parts = abs.split('.');
  if (parts.length !== 2) return E.REGEX_FALLA;
  if (parts[0].length !== 1 || parts[1].length !== 3) return E.REGEX_FALLA;
  return E.OK;
}

export function getCodigoTipoDoc(cod: string): number {
  const map: Record<string, number> = {
    '0': 0,
    '1': 1,
    '4': 4,
    '6': 6,
    '7': 7,
    A: 10,
    B: 11,
    C: 12,
    D: 13,
    E: 14,
    F: 15
  };
  return map[cod] ?? -1;
}

export function validaRucDeclarante(ruc: string | null, NUM_RUC: string): number {
  if (isNullOrEmpty(ruc)) return E.VACIO;
  if (ruc!.length !== 11) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.NUMERICO.test(ruc!)) return E.REGEX_FALLA;
  if (ruc !== NUM_RUC) return E.RUC_NO_COINCIDE_DECLARANTE;
  return E.OK;
}

export function validaIdRazonSocial(nombre: string | null): number {
  if (isNullOrEmpty(nombre)) return E.VACIO;
  if (nombre!.length > 1500) return E.LONGITUD_INCORRECTA;
  // REGEX_NOMBRE_RAZONSOCIAL is "^[\\s\\S]*$" (accepts any char, multiline)
  return E.OK;
}

export function validaPeriodo(periodo: string | null, PERIODO: string): number {
  if (isNullOrEmpty(periodo)) return E.VACIO;
  if (periodo!.length !== 6) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.PERIODO_YYYYMM.test(periodo!)) return E.REGEX_PERIODO;
  if (periodo !== PERIODO) return E.PERIODO_NO_COINCIDE;
  return E.OK;
}

export function validaFechaEmision(
  fechaEmision: string | null,
  fechaVencimiento: string | null,
  PER_PERI_TRIBUTA: string,
  codTipoCDP: string
): number {
  if (isNullOrEmpty(fechaEmision)) return E.VACIO;
  if (fechaEmision!.length !== 10) return E.LONGITUD_INCORRECTA;
  if (!isValidDate(fechaEmision!)) return E.FECHA_INVALIDA;

  const parts = fechaEmision!.split('/');
  if (parts.length !== 3) return E.FECHA_INVALIDA;
  if (!parts.every((p) => /^\d+$/.test(p))) return E.FECHA_INVALIDA;

  const [, m, y] = parts;
  const z = `${y}${m}`;
  const periodo = parseInt(PER_PERI_TRIBUTA, 10);
  const fechaEmi = parseInt(z, 10);

  if (codTipoCDP !== PVSIRE_VOUCHER_CODES.RECIBO_SERVICIO_PUBLICO) {
    if (fechaEmi < periodo) return E.FECHA_MENOR_PERIODO;
    if (fechaEmi > periodo) return E.FECHA_MAYOR_PERIODO;
  }

  if (!isNullOrEmpty(fechaVencimiento)) {
    if (fechaVencimiento!.length !== 10) return E.OK;
    if (!isValidDate(fechaVencimiento!)) return E.OK;
    const partsV = fechaVencimiento!.split('/');
    const fechaVen = parseInt(`${partsV[2]}${partsV[1]}`, 10);
    if (fechaEmi !== periodo && fechaVen !== periodo && codTipoCDP === PVSIRE_VOUCHER_CODES.RECIBO_SERVICIO_PUBLICO) {
      if (fechaEmi < periodo) return E.FECHA_MENOR_PERIODO;
      if (fechaEmi > periodo) return E.FECHA_MAYOR_PERIODO;
    }
  }
  return E.OK;
}

export function validaTipoComprobante(tipoCP: string | null, isIncluido: boolean): number {
  if (isNullOrEmpty(tipoCP)) return E.VACIO;
  if (tipoCP!.length !== 2) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.TIPO_CP.test(tipoCP!)) return E.REGEX_FALLA;
  if (!PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP!)) return E.TIPO_CP_NO_EN_LISTA;
  if (isIncluido && !PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipoCP!)) return E.TIPO_CP_NO_EN_LISTA;
  return E.OK;
}

export function validaNumSerie(numSerie: string | null, tipoCP: string, isIncluido: boolean): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  const esCompro = isIncluido ? PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipo) : PVSIRE_VOUCHER_TYPES_RVIE.has(tipo);

  if (!esCompro || !tipo.trim()) return E.OK;

  const rules = PVSIRE_VOUCHER_RULES[tipo];
  if (!rules) return E.OK;
  const sr = isIncluido ? rules.serieRules.incluido : rules.serieRules.normal;

  if (sr.required && isNullOrEmpty(numSerie)) return E.VACIO;
  if (isNullOrEmpty(numSerie)) return E.OK;

  const lenOk = sr.exactLength ? numSerie!.length === sr.maxLength : numSerie!.length <= sr.maxLength;
  if (!lenOk) return E.SERIE_LONGITUD;
  if (!validaExpresion(numSerie!, sr.regexKey)) return E.SERIE_REGEX;
  return E.OK;
}

export function validaNumCP(numCP: string | null, numSerie: string, tipoCP: string, isIncluido: boolean): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  const esCompro = isIncluido ? PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipo) : PVSIRE_VOUCHER_TYPES_RVIE.has(tipo);
  if (!esCompro) return E.OK;

  const rules = PVSIRE_VOUCHER_RULES[tipo];
  if (!rules) return E.OK;
  const nr = rules.numCpRule;

  if (!nr.required && isNullOrEmpty(numCP)) return E.OK;
  if (nr.required && isNullOrEmpty(numCP)) return E.VACIO;

  const lenOk = nr.exactLength ? numCP!.length === nr.maxLength : numCP!.length <= nr.maxLength;
  if (!lenOk) return E.NUMCP_LONGITUD;

  // Liquidación de compras (04): the regex depends on the series
  if (tipo === PVSIRE_VOUCHER_CODES.LIQUIDACION_COMPRAS) {
    const regexKey = numSerie.startsWith('E') ? 'NUMERICO8' : 'NUMERICO7';
    if (!validaExpresion(numCP!, regexKey)) return E.NUMCP_REGEX;
  } else if (!validaExpresion(numCP!, nr.regexKey)) {
    return E.NUMCP_REGEX;
  }
  if (/^\d+$/.test(numCP!) && parseInt(numCP!, 10) <= 0) return E.NUMCP_REGEX;
  return E.OK;
}

export function validaTipoDocIdentidad(
  tipoDocIdentidad: string | null,
  tipoCP: string,
  tipoCPMod: string,
  valFacExpString: string,
  valTotalCPString: string,
  nroFinal: string,
  isIncluido: boolean
): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  const esCompro = isIncluido ? PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipo) : PVSIRE_VOUCHER_TYPES_RVIE.has(tipo);
  if (!esCompro) return E.OK;

  // Types where the identity document is optional
  const tipoCP_1 = [
    '00',
    '05',
    '06',
    '07',
    '08',
    '11',
    '12',
    '13',
    '14',
    '15',
    '16',
    '18',
    '28',
    '30',
    '34',
    '35',
    '36',
    '37',
    '55',
    '56',
    '64',
    '87',
    '88'
  ];
  const tipoCP_2 = ['07', '08', '87', '88'];
  const tipoCPMod_1 = ['03', '12', '13', '14', '36'];
  const tipoCP_3 = ['03', '12'];

  const valFacExpoOk = validarDecimales(valFacExpString, 1);
  const valFactExpo = valFacExpoOk ? parseFloat(valFacExpString) : 0;
  const isValFacExpoMayorCero = valFactExpo > 0;

  const valTotalCPOk = validarDecimales(valTotalCPString, 1);
  const valTotalCP = valTotalCPOk ? parseFloat(valTotalCPString) : 0;
  const isValTotalCPMenor = valTotalCP < 700;

  const isNroFinalNoEmpty = !!nroFinal.trim();

  const isTipoDocOpcional =
    tipoCP_1.includes(tipo) ||
    (tipoCP_2.includes(tipo) && tipoCPMod_1.includes(tipoCPMod)) ||
    isValFacExpoMayorCero ||
    (isValTotalCPMenor && tipoCP_3.includes(tipo)) ||
    isNroFinalNoEmpty;

  if (isTipoDocOpcional && isNullOrEmpty(tipoDocIdentidad)) return E.OK;
  if (isNullOrEmpty(tipoDocIdentidad)) return E.VACIO;
  if (tipoDocIdentidad!.length !== 1) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.TIPO_DOC_IDENT.test(tipoDocIdentidad!)) return E.REGEX_FALLA;
  if (!PVSIRE_DOC_IDENT_TYPES.has(tipoDocIdentidad!)) return E.TIPO_DOC_NO_EN_LISTA;
  return E.OK;
}

export function validaNumDocIdentidad(
  numDocIdentidad: string | null,
  tipoDocIdentidad: string,
  tipoCP: string,
  isIncluido: boolean
): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  const esCompro = isIncluido ? PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipo) : PVSIRE_VOUCHER_TYPES_RVIE.has(tipo);
  if (!esCompro) return E.OK;

  if (isNullOrEmpty(tipoDocIdentidad)) {
    if (numDocIdentidad && numDocIdentidad.length > 15) return E.LONGITUD_INCORRECTA;
    if (numDocIdentidad && !PVSIRE_REGEX.ALFANUMERICO.test(numDocIdentidad)) return E.REGEX_FALLA;
    return E.OK;
  }
  const nTipoDoc = getCodigoTipoDoc(tipoDocIdentidad);
  if (nTipoDoc < 0) return E.OK;
  const rule = PVSIRE_DOC_IDENT_RULES[tipoDocIdentidad];
  if (!rule) return E.OK;

  if (isNullOrEmpty(numDocIdentidad)) return E.VACIO;
  const lenOk = rule.exactLength
    ? numDocIdentidad!.length === rule.maxLength
    : numDocIdentidad!.length <= rule.maxLength;
  if (!lenOk) return E.LONGITUD_INCORRECTA;

  const regexOk = rule.numeric
    ? PVSIRE_REGEX.NUMERICO.test(numDocIdentidad!)
    : PVSIRE_REGEX.ALFANUMERICO.test(numDocIdentidad!);
  if (!regexOk) return E.REGEX_FALLA;

  if (rule.mod11 && !isValidRucMod11(numDocIdentidad!)) return E.RUC_MOD11_INVALIDO;
  return E.OK;
}

export function validaMoneda(moneda: string | null): number {
  if (isNullOrEmpty(moneda)) return E.VACIO;
  if (moneda!.length !== 3) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_CURRENCY_CODES.has(moneda!)) return E.REGEX_FALLA;
  return E.OK;
}

export function validaTipoCambio(tipoCambio: string | null, moneda: string, monedaContabilidad: string): number {
  const monedaVacia = isNullOrEmpty(moneda);
  if (monedaVacia) {
    if (isNullOrEmpty(tipoCambio)) return E.VACIO;
    const isNeg = tipoCambio!.startsWith('-');
    if ((!isNeg && tipoCambio!.length !== 5) || (isNeg && tipoCambio!.length !== 6)) {
      return E.LONGITUD_INCORRECTA;
    }
    const v = validarFormatoTipoCambio(tipoCambio!);
    if (v > 0) return v;
    if (!validarDecimales(tipoCambio, 4)) return E.TC_FORMATO_DECIMAL;
    return E.OK;
  }
  if (PVSIRE_CURRENCY_CODES.has(moneda)) {
    if (moneda === monedaContabilidad) {
      if (!isNullOrEmpty(tipoCambio)) return E.TC_NO_DEBE_TENER_VALOR;
      return E.OK;
    }
    if (isNullOrEmpty(tipoCambio)) return E.VACIO;
    const isNeg = tipoCambio!.startsWith('-');
    if ((!isNeg && tipoCambio!.length !== 5) || (isNeg && tipoCambio!.length !== 6)) {
      return E.LONGITUD_INCORRECTA;
    }
    const v = validarFormatoTipoCambio(tipoCambio!);
    if (v > 0) return v;
    if (!validarDecimales(tipoCambio, 4)) return E.TC_FORMATO_DECIMAL;
  }
  return E.OK;
}

export function isZeroDecimal(valor: string): boolean {
  const n = parseFloat(valor);
  return !isNaN(n) && n === 0;
}

export function validarFormatoMonto(valor: string): number {
  if (!/^-?\d+(\.\d+)?$/.test(valor)) return E.REGEX_FALLA;
  const abs = valor.replace(/^-/, '');
  const parts = abs.split('.');
  const entero = parts[0].length;
  const decimal = parts.length > 1 ? parts[1].length : 0;
  if (entero > 12 || decimal > 2) return E.LONGITUD_INCORRECTA;
  return E.OK;
}

function checkLongitudMonto(valor: string): boolean {
  const isNeg = valor.startsWith('-');
  return (!isNeg && valor.length > 15) || (isNeg && valor.length > 16);
}

// Shared by 9 identical PVSIRE amount validators. PVSIRE allows up to 15 chars, 16 if negative (sign).
function validarMontoEstandar(
  valor: string | null,
  tipoCP: string,
  ncFlags: { nc: Set<string>; servicioPub: boolean } = {
    nc: PVSIRE_TIPO_CP_NOTA_CREDITO,
    servicioPub: true
  }
): number {
  const enLista = PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP) && !isNullOrEmpty(tipoCP);
  if (!enLista) {
    if (isNullOrEmpty(valor)) return E.VACIO;
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    return E.OK;
  }

  if (isNullOrEmpty(valor)) return E.VACIO;

  if (ncFlags.nc.has(tipoCP)) {
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    if (validarDecimales(valor, 2)) return E.OK;
    if (!isZeroDecimal(valor!)) return E.VALOR_NO_ES_CERO_NI_VALIDO;
    return E.OK;
  }

  if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
  const v = validarFormatoMonto(valor!);
  if (v > 0) return v;
  if (ncFlags.servicioPub && PVSIRE_TIPO_CP_SERVICIO_PUB.has(tipoCP)) {
    if (validarDecimales(valor, 5)) return E.OK;
    return E.REGEX_FALLA;
  }
  if (validarDecimales(valor, 3)) return E.OK;
  return E.VALOR_DEBE_SER_POSITIVO;
}

export function validaValorMtoExonerado(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorMtoInafecto(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorISC(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorBIGravIVAP(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorIVAP(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorICBPER(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

// Variant: uses NC_BASICA (07 only); anything else always accepts positive and negative.
export function validaValorOtrosTributos(valor: string | null, tipoCP: string): number {
  // Inlined because the final logic differs from the standard helper.
  const enLista = PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP) && !isNullOrEmpty(tipoCP);
  if (!enLista) {
    if (isNullOrEmpty(valor)) return E.VACIO;
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    return E.OK;
  }
  if (isNullOrEmpty(valor)) return E.VACIO;
  if (PVSIRE_TIPO_CP_NC_BASICA.has(tipoCP)) {
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    if (validarDecimales(valor, 2)) return E.OK;
    if (!isZeroDecimal(valor!)) return E.VALOR_NO_ES_CERO_NI_VALIDO;
    return E.OK;
  }
  if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
  const v = validarFormatoMonto(valor!);
  if (v > 0) return v;
  if (validarDecimales(valor, 5)) return E.OK;
  return E.REGEX_FALLA;
}

export function validaValorTotalCP(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

export function validaValorFacturadoExportacion(valor: string | null, tipoCP: string): number {
  return validarMontoEstandar(valor, tipoCP);
}

// Variant: for NC with a non-zero value, fechaEmisionMod is required (230).
export function validaValorBIGravada(
  valor: string | null,
  tipoCP: string,
  fechaEmisionMod: string[],
  PER_PERI_TRIBUTA: string
): number {
  const enLista = PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP) && !isNullOrEmpty(tipoCP);
  if (!enLista) {
    if (isNullOrEmpty(valor)) return E.VACIO;
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    return E.OK;
  }

  if (isNullOrEmpty(valor)) {
    return E.OK; // empty BI Gravada is allowed outside NC
  }

  if (PVSIRE_TIPO_CP_NOTA_CREDITO.has(tipoCP)) {
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    if (!validarDecimales(valor, 2)) {
      if (!isZeroDecimal(valor!)) return E.VALOR_NO_ES_CERO_NI_VALIDO;
      return E.OK;
    }
    if (!fechaEmisionMod || fechaEmisionMod.length === 0) return E.NC_SIN_FECHA_EMISION_MOD_BI;
    return validarFechasEmisionMod(fechaEmisionMod, PER_PERI_TRIBUTA, E.NC_SIN_FECHA_EMISION_MOD_BI);
  }
  if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
  const v = validarFormatoMonto(valor!);
  if (v > 0) return v;
  if (PVSIRE_TIPO_CP_SERVICIO_PUB.has(tipoCP)) {
    if (validarDecimales(valor, 5)) return E.OK;
    return E.REGEX_FALLA;
  }
  if (validarDecimales(valor, 3)) return E.OK;
  return E.VALOR_DEBE_SER_POSITIVO;
}

// Variant: for NC with a non-zero value, fechaEmisionMod is required (231).
export function validaValorIGVIPM(
  valor: string | null,
  tipoCP: string,
  fechaEmisionMod: string[],
  PER_PERI_TRIBUTA: string
): number {
  const enLista = PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP) && !isNullOrEmpty(tipoCP);
  if (!enLista) {
    if (isNullOrEmpty(valor)) return E.VACIO;
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    return E.OK;
  }
  if (isNullOrEmpty(valor)) return E.VACIO;

  if (PVSIRE_TIPO_CP_NOTA_CREDITO.has(tipoCP)) {
    if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
    const v = validarFormatoMonto(valor!);
    if (v > 0) return v;
    if (!validarDecimales(valor, 2)) {
      if (!isZeroDecimal(valor!)) return E.VALOR_NO_ES_CERO_NI_VALIDO;
      return E.OK;
    }
    if (!fechaEmisionMod || fechaEmisionMod.length === 0) return E.NC_SIN_FECHA_EMISION_MOD_IGV;
    return validarFechasEmisionMod(fechaEmisionMod, PER_PERI_TRIBUTA, E.NC_SIN_FECHA_EMISION_MOD_IGV);
  }
  if (checkLongitudMonto(valor!)) return E.LONGITUD_INCORRECTA;
  const v = validarFormatoMonto(valor!);
  if (v > 0) return v;
  if (PVSIRE_TIPO_CP_SERVICIO_PUB.has(tipoCP)) {
    if (validarDecimales(valor, 5)) return E.OK;
    return E.REGEX_FALLA;
  }
  if (validarDecimales(valor, 3)) return E.OK;
  return E.VALOR_DEBE_SER_POSITIVO;
}

export function validaValorDsctoBI(
  valor: string | null,
  tipoCP: string,
  fechaEmisionMod: string[],
  PER_PERI_TRIBUTA: string
): number {
  return validaValorBIGravada(valor, tipoCP, fechaEmisionMod, PER_PERI_TRIBUTA);
}

export function validaValorDsctoIGVIPM(
  valor: string | null,
  tipoCP: string,
  fechaEmisionMod: string[],
  PER_PERI_TRIBUTA: string
): number {
  return validaValorIGVIPM(valor, tipoCP, fechaEmisionMod, PER_PERI_TRIBUTA);
}

function validarFechasEmisionMod(fechas: string[], PER_PERI_TRIBUTA: string, errorCode: number): number {
  const periodo = parseInt(PER_PERI_TRIBUTA, 10);
  for (const fecha of fechas) {
    if (isNullOrEmpty(fecha)) return errorCode;
    if (fecha.length !== 10) return errorCode;
    if (!isValidDate(fecha)) return errorCode;
    const parts = fecha.split('/');
    const fechaEmi = parseInt(`${parts[2]}${parts[1]}`, 10);
    if (fechaEmi !== periodo) return errorCode;
  }
  return E.OK;
}

export function validaCLU(clu: string | null): number {
  if (isNullOrEmpty(clu)) return E.OK;
  if (clu!.length > 200) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.TEXTO_HASTA_200.test(clu!)) return E.REGEX_FALLA;
  return E.OK;
}

export function validaIdProyecto(idProyecto: string | null): number {
  if (isNullOrEmpty(idProyecto)) return E.OK;
  if (!PVSIRE_REGEX.ID_PROYECTO.test(idProyecto!)) return E.REGEX_FALLA;
  return E.OK;
}

// NC/ND reference an original voucher. PVSIRE requires the parallel comma-separated lists
// (tipoCPMod, fechaEmisionMod, numSerieMod, numCPMod) to have the same length, each item valid.

const PVSIRE_TIPO_CP_NOTAS = new Set(['07', '08', '87', '88']);

export function validaFechaEmisionModUni(
  fechaEmisionMod: string,
  fechaEmision: string,
  PER_PERI_TRIBUTA: string
): number {
  if (fechaEmisionMod.length !== 10) return E.LONGITUD_INCORRECTA;
  if (!isValidDate(fechaEmisionMod)) return E.FECHA_INVALIDA;

  if (fechaEmision.length === 10 && isValidDate(fechaEmision)) {
    const [d1, m1, y1] = fechaEmision.split('/').map((p) => parseInt(p, 10));
    const [d2, m2, y2] = fechaEmisionMod.split('/').map((p) => parseInt(p, 10));
    const ts1 = y1 * 10000 + m1 * 100 + d1;
    const ts2 = y2 * 10000 + m2 * 100 + d2;
    if (ts2 > ts1) return 234;
  }

  const [, m, y] = fechaEmisionMod.split('/').map((p) => parseInt(p, 10));
  const periodo = parseInt(PER_PERI_TRIBUTA, 10);
  const fechaEmi = y * 100 + m;
  if (fechaEmi > periodo) return E.FECHA_MAYOR_PERIODO;
  return E.OK;
}

export function validaFechaEmisionMod(
  fechaEmisionMod: string,
  fechaEmision: string,
  tipoCP: string,
  PER_PERI_TRIBUTA: string
): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  if (fechaEmisionMod.length > 1500) return E.LONGITUD_INCORRECTA;

  if (PVSIRE_VOUCHER_TYPES_RVIE.has(tipo) && !isNullOrEmpty(fechaEmision)) {
    if (PVSIRE_TIPO_CP_NOTAS.has(tipo)) {
      if (isNullOrEmpty(fechaEmisionMod)) return E.VACIO;
      const fechas = fechaEmisionMod.split(',');
      for (const f of fechas) {
        const v = validaFechaEmisionModUni(f, fechaEmision, PER_PERI_TRIBUTA);
        if (v > 0) return v;
      }
    } else if (!isNullOrEmpty(fechaEmisionMod)) {
      return 224;
    }
  }
  return E.OK;
}

export function validaTipoCpModUni(tipoCpMod: string): number {
  const tipo = tipoCpMod === '' ? '-' : tipoCpMod;
  if (PVSIRE_VOUCHER_TYPES_RVIE.has(tipo) || tipo === PVSIRE_VOUCHER_CODES.RECIBO_HONORARIOS) {
    if (isNullOrEmpty(tipoCpMod)) return E.VACIO;
    if (tipoCpMod.length !== 2) return E.LONGITUD_INCORRECTA;
    if (!PVSIRE_REGEX.TIPO_CP.test(tipoCpMod)) return E.REGEX_FALLA;
    if (tipoCpMod === PVSIRE_VOUCHER_CODES.RECIBO_HONORARIOS || tipoCpMod === PVSIRE_VOUCHER_CODES.NOTA_CREDITO) {
      return 228;
    }
    if (!PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipoCpMod)) return E.TIPO_CP_NO_EN_LISTA;
    return E.OK;
  }
  if (tipoCpMod.length !== 2) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.TIPO_CP.test(tipoCpMod)) return E.REGEX_FALLA;
  if (!PVSIRE_VOUCHER_TYPES_INCLUIDOS.has(tipoCpMod)) return E.TIPO_CP_NO_EN_LISTA;
  return E.OK;
}

export function validaTipoCpMod(tipoCpMod: string, tipoCp: string, fechaEmisionMod: string): number {
  const tipo = tipoCp === '' ? '-' : tipoCp;
  if (tipoCpMod.length > 1500) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_VOUCHER_TYPES_RVIE.has(tipo)) return E.OK;

  if (PVSIRE_TIPO_CP_NOTAS.has(tipo)) {
    if (isNullOrEmpty(tipoCpMod)) return E.VACIO;
    const listaTipo = tipoCpMod.split(',');
    const listaFecha = fechaEmisionMod.split(',');
    if (listaTipo.length !== listaFecha.length) return E.LONGITUD_INCORRECTA;
    for (const t of listaTipo) {
      const v = validaTipoCpModUni(t);
      if (v > 0) return v;
    }
    return E.OK;
  }
  if (!isNullOrEmpty(tipoCpMod)) return 224;
  return E.OK;
}

export function validaNumSerieModUni(numSerie: string, tipoCPMod: string, isIncluido: boolean): number {
  const tipo = tipoCPMod === '' ? '-' : tipoCPMod;
  if (PVSIRE_VOUCHER_TYPES_RVIE.has(tipo)) {
    if (!tipo.trim()) return E.OK;
    const rules = PVSIRE_VOUCHER_RULES[tipo];
    if (!rules) return E.OK;
    const sr = isIncluido ? rules.serieRules.incluido : rules.serieRules.normal;

    if (sr.required && isNullOrEmpty(numSerie)) return E.VACIO;
    if (isNullOrEmpty(numSerie)) return E.OK;
    const lenOk = sr.exactLength ? numSerie.length === sr.maxLength : numSerie.length <= sr.maxLength;
    if (!lenOk) return E.LONGITUD_INCORRECTA;
    if (!validaExpresion(numSerie, sr.regexKey)) return E.REGEX_FALLA;
    return E.OK;
  }
  if (numSerie.length > 20) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.ALFANUMERICO.test(numSerie)) return E.REGEX_FALLA;
  return E.OK;
}

export function validaNumSerieMod(numSerie: string, tipoCP: string, tipoCPMod: string, isIncluido: boolean): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  if (numSerie.length > 1500) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_VOUCHER_TYPES_RVIE.has(tipo)) return E.OK;

  if (PVSIRE_TIPO_CP_NOTAS.has(tipo)) {
    if (isNullOrEmpty(numSerie)) return E.VACIO;
    const listaTipo = tipoCPMod.split(',');
    const listaSerie = numSerie.split(',');
    if (listaTipo.length !== listaSerie.length) return E.LONGITUD_INCORRECTA;
    for (let i = 0; i < listaTipo.length; i++) {
      const v = validaNumSerieModUni(listaSerie[i], listaTipo[i], isIncluido);
      if (v > 0) return v;
    }
    return E.OK;
  }
  if (!isNullOrEmpty(numSerie)) return 224;
  return E.OK;
}

export function validaNumCPModUni(numCP: string, tipoCPMod: string, numSerieMod: string): number {
  const tipo = tipoCPMod === '' ? '-' : tipoCPMod;
  if (PVSIRE_VOUCHER_TYPES_RVIE.has(tipo)) {
    const rules = PVSIRE_VOUCHER_RULES[tipo];
    if (!rules) return E.OK;
    const nr = rules.numCpRule;
    if (!nr.required && isNullOrEmpty(numCP)) return E.OK;
    if (nr.required && isNullOrEmpty(numCP)) return E.VACIO;
    const lenOk = nr.exactLength ? numCP.length === nr.maxLength : numCP.length <= nr.maxLength;
    if (!lenOk) return E.LONGITUD_INCORRECTA;
    if (tipoCPMod === PVSIRE_VOUCHER_CODES.LIQUIDACION_COMPRAS) {
      const regexKey = numSerieMod.startsWith('E') ? 'NUMERICO8' : 'NUMERICO7';
      if (!validaExpresion(numCP, regexKey)) return E.REGEX_FALLA;
    } else if (!PVSIRE_REGEX.NUMERICO.test(numCP)) {
      return E.REGEX_FALLA;
    }
    return E.OK;
  }
  if (numCP.length > 20) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_REGEX.ALFANUMERICO.test(numCP)) return E.REGEX_FALLA;
  return E.OK;
}

export function validaNumCPMod(numCP: string, tipoCP: string, tipoCPMod: string, numSerieMod: string): number {
  const tipo = tipoCP === '' ? '-' : tipoCP;
  if (numCP.length > 1500) return E.LONGITUD_INCORRECTA;
  if (!PVSIRE_VOUCHER_TYPES_RVIE.has(tipo)) return E.OK;

  if (PVSIRE_TIPO_CP_NOTAS.has(tipo)) {
    if (isNullOrEmpty(numCP)) return E.VACIO;
    const listaTipo = tipoCPMod.split(',');
    const listaNum = numCP.split(',');
    const listaSerie = numSerieMod.split(',');
    if (listaNum.length !== listaSerie.length || listaNum.length !== listaTipo.length) {
      return E.LONGITUD_INCORRECTA;
    }
    for (let i = 0; i < listaTipo.length; i++) {
      const v = validaNumCPModUni(listaNum[i], listaTipo[i], listaSerie[i]);
      if (v > 0) return v;
    }
    return E.OK;
  }
  if (isNullOrEmpty(numCP)) return E.OK;
  return 224;
}

// SUNAT assigns the CAR automatically, so it must be empty in a replacement of the propuesta.
export function validaCAR(car: string | null): number {
  if (!isNullOrEmpty(car)) return ERCE.CAR_DEBE_IR_VACIO;
  return E.OK;
}

// Differs from RVIE: codes 91, 97, 98 are prohibited in purchases.
export function validaTipoComprobanteRCE(tipoCP: string | null): number {
  if (isNullOrEmpty(tipoCP)) return ERCE.VACIO_RCE;
  if (tipoCP!.length !== 2) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.ALFANUMERICO.test(tipoCP!)) return ERCE.REGEX_RCE;
  if (!PVSIRE_VOUCHER_TYPES_RVIE.has(tipoCP!)) return ERCE.TIPO_CP_PROHIBIDO_RCE;
  if (PVSIRE_RCE_TIPOS_PROHIBIDOS.has(tipoCP!)) return ERCE.TIPO_CP_PROHIBIDO_RCE;
  return E.OK;
}

export function validaCodDam(codDam: string | null, codTipoCPMod: string): number {
  const requerido = PVSIRE_RCE_TIPOS_REQUIEREN_DAM.has(codTipoCPMod);
  if (isNullOrEmpty(codDam)) {
    return requerido ? ERCE.VACIO_RCE : E.OK;
  }
  if (codDam!.length !== 3) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.ALFANUMERICO.test(codDam!)) return ERCE.REGEX_RCE;
  if (!PVSIRE_REGEX.CODIGOS_ADUANA.test(codDam!)) return ERCE.COD_DAM_NO_EN_LISTA;
  return E.OK;
}

export function validaClasifBssSss(clasifBssSss: string | null, codBbSS: string): number {
  if (isNullOrEmpty(clasifBssSss)) {
    if (codBbSS === '1') return ERCE.CLASIF_REQUERIDO;
    return E.OK;
  }
  if (clasifBssSss!.length !== 1) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.NUMERICO.test(clasifBssSss!)) return ERCE.REGEX_RCE;
  if (!PVSIRE_CLASIF_BSS_VALIDOS.has(clasifBssSss!)) return ERCE.CLASIF_NO_EN_LISTA;
  return E.OK;
}

// Required when idProyecto starts with "1" and tipoCP != 25.
export function validaPorcPart(porcPart: string | null, idProyecto: string, tipoCP: string): number {
  if (!isNullOrEmpty(porcPart) && !/^\d{1,2}(\.\d{1,2})?$/.test(porcPart!)) {
    return ERCE.REGEX_RCE;
  }
  const condicion1 = !isNullOrEmpty(idProyecto) && idProyecto.charAt(0) === '1';
  if (condicion1 && tipoCP !== '25' && isNullOrEmpty(porcPart)) {
    return ERCE.PORC_PART_REQUERIDO;
  }
  return E.OK;
}

export function validaIMB(valor: string | null, tipoCP: string): number {
  if (isNullOrEmpty(valor)) return E.OK;
  const isNeg = valor!.startsWith('-');
  const isNC = PVSIRE_TIPO_CP_NOTA_CREDITO.has(tipoCP);
  if (isNeg) {
    if (valor!.length > 16) return ERCE.LONGITUD_RCE;
    if (!validarDecimales(valor, 2)) return ERCE.REGEX_RCE;
    if (!isNC) {
      const mto = parseFloat(valor!);
      if (mto === 0) return E.OK;
      return ERCE.IMB_VALOR_INVALIDO;
    }
  } else {
    if (valor!.length > 15) return ERCE.LONGITUD_RCE;
    if (!validarDecimales(valor, 3)) return ERCE.REGEX_RCE;
    if (isNC) {
      const mto = parseFloat(valor!);
      if (mto === 0) return E.OK;
      return ERCE.IMB_VALOR_INVALIDO;
    }
  }
  return E.OK;
}

// Must be empty in a replacement of the propuesta; positions 38-41 are already sireAutoFilled in field-registry.

export function validaCAROrig(valor: string | null): number {
  return isNullOrEmpty(valor) ? E.OK : ERCE.DEBE_IR_VACIO;
}

export function validaDetraccion(valor: string | null): number {
  return isNullOrEmpty(valor) ? E.OK : ERCE.DEBE_IR_VACIO;
}

export function validaCodTipoNota(valor: string | null): number {
  return isNullOrEmpty(valor) ? E.OK : ERCE.DEBE_IR_VACIO;
}

export function validaCodEstCDP(valor: string | null): number {
  return isNullOrEmpty(valor) ? E.OK : ERCE.DEBE_IR_VACIO;
}

export function validaAnioEmisionRCE(anio: string | null, tipoCP: string, PERIODO: string): number {
  const requerido = PVSIRE_RCE_TIPOS_CON_ANIO.has(tipoCP);
  if (isNullOrEmpty(anio)) return requerido ? ERCE.VACIO_RCE : E.OK;
  if (anio!.length !== 4) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.NUMERICO.test(anio!)) return ERCE.REGEX_RCE;
  if (requerido) {
    const a = parseInt(anio!, 10);
    const p = parseInt(PERIODO.substring(0, 4), 10);
    if (a <= 1981 || a > p) return 420;
  }
  return E.OK;
}

export function validaNumSerieRCE(numSerie: string | null, tipoCP: string): number {
  const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
  if (!cp) return E.OK;
  const serie = cp.numSerie;
  if (isNullOrEmpty(numSerie)) {
    return serie.obligatorio ? ERCE.VACIO_RCE : E.OK;
  }
  const lenOk = serie.exactitud ? numSerie!.length === serie.longitud : numSerie!.length <= serie.longitud;
  if (!lenOk) return ERCE.LONGITUD_RCE;
  // DAM/DSI: the series must be in the customs code list
  if (PVSIRE_RCE_TIPOS_CON_ANIO.has(tipoCP) && !PVSIRE_REGEX.CODIGOS_ADUANA.test(numSerie!)) {
    return 419;
  }
  const reElec = new RegExp(serie.validacionElectronico);
  const reFis = new RegExp(serie.validacionFisico);
  if (!reElec.test(numSerie!) && !reFis.test(numSerie!)) {
    return ERCE.REGEX_RCE;
  }
  return E.OK;
}

export function validaNumCPRCE(numCP: string | null, tipoCP: string, numSerie: string): number {
  const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
  if (!cp) return E.OK;
  const numero = cp.numCp;
  if (tipoCP === '00') return E.OK;
  if (numero.obligatorio && isNullOrEmpty(numCP)) return ERCE.VACIO_RCE;
  if (isNullOrEmpty(numCP)) return E.OK;
  const lenOk = numero.exactitud ? numCP!.length === numero.longitud : numCP!.length <= numero.longitud;
  if (!lenOk) return ERCE.LONGITUD_RCE;
  // Liquidación de compras (04): the regex depends on the series
  if (tipoCP === PVSIRE_VOUCHER_CODES.LIQUIDACION_COMPRAS) {
    const maximo = numSerie.startsWith('E') ? '8' : '7';
    const regex = new RegExp(numero.validacion.replace('[MAXIMO]', maximo));
    if (!regex.test(numCP!)) return ERCE.REGEX_RCE;
    return E.OK;
  }
  if (PVSIRE_RCE_TIPOS_NUMCP_NUMERICO.has(tipoCP)) {
    if (!/^0*([1-9][0-9]*)$/.test(numCP!)) return ERCE.REGEX_RCE;
  } else {
    if (!/^[\w-]+$/.test(numCP!)) return ERCE.REGEX_RCE;
  }
  return E.OK;
}

function validarMontoRCE(valor: string | null, tipoCP: string, idProyecto: string, nroFinal: string): number {
  if (isNullOrEmpty(valor)) return ERCE.VACIO_RCE;
  if (!isNullOrEmpty(nroFinal) && valor !== '0.00') return 424;

  const isNeg = valor!.startsWith('-');
  const parts = valor!.split('.');
  if (parts.length === 2) {
    const entero = parts[0].replace('-', '');
    if (entero.length > 0) {
      if (isNeg && parts[0].length > 13) return ERCE.LONGITUD_RCE; // 12 digits + sign
      if (!isNeg && entero.length > 12) return ERCE.LONGITUD_RCE;
    }
    if (parts[1].length > 0) {
      if (parts[1].length > 2) return ERCE.REGEX_RCE;
      if (!/^[0-9]*$/.test(parts[1])) return ERCE.REGEX_RCE;
    }
  } else {
    if (isNeg && valor!.length > 13) return ERCE.LONGITUD_RCE;
    if (!isNeg && valor!.length > 12) return ERCE.LONGITUD_RCE;
  }

  if (!PVSIRE_RCE_COMPROBANTES.has(tipoCP)) return E.OK;

  const num = parseFloat(valor!);
  const isMype1 = tipoCP === PVSIRE_RCE_TIPO_CP_MYPE && idProyecto.startsWith('1');
  if (PVSIRE_RCE_TIPO_CP_NEGATIVO.has(tipoCP) || isMype1) {
    if (num > 0) return 425;
    if (!PVSIRE_RCE_PATER_NEGATIVO.test(valor!)) return ERCE.REGEX_RCE;
  } else if (PVSIRE_RCE_TIPO_CP_POSNEG.has(tipoCP)) {
    if (!PVSIRE_RCE_PATER_MONTO.test(valor!)) return ERCE.REGEX_RCE;
  } else {
    if (num < 0) return 425;
    if (!PVSIRE_RCE_PATER_POSITIVO.test(valor!)) return ERCE.REGEX_RCE;
  }
  return E.OK;
}

export function validaValorBIGravadaRCE(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string
): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
}

export function validaValorIGVIPMDG(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string,
  BIGravada: string = ''
): number {
  const result = validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
  if (result !== E.OK) return result;
  if (BIGravada && valor && PVSIRE_RCE_COMPROBANTES.has(tipoCP)) {
    const bi = parseFloat(BIGravada);
    const igv = parseFloat(valor);
    if (!isNaN(bi) && !isNaN(igv) && bi < 0 && igv > 0) return 425;
  }
  return E.OK;
}

export function validaValorBIGravadaDGNG(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string
): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
}

export function validaValorIGVIPMDGNG(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string,
  BIGravadaDGNG: string = ''
): number {
  const result = validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
  if (result !== E.OK) return result;
  if (BIGravadaDGNG && valor && PVSIRE_RCE_COMPROBANTES.has(tipoCP)) {
    const bi = parseFloat(BIGravadaDGNG);
    const igv = parseFloat(valor);
    if (!isNaN(bi) && !isNaN(igv) && bi < 0 && igv > 0) return 425;
  }
  return E.OK;
}

export function validaValorBIGravadaDNG(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string
): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
}

export function validaValorIGVIPMDNG(
  valor: string | null,
  tipoCP: string,
  idProyecto: string,
  nroFinal: string,
  BIGravadaDNG: string = ''
): number {
  const result = validarMontoRCE(valor, tipoCP, idProyecto, nroFinal);
  if (result !== E.OK) return result;
  if (BIGravadaDNG && valor && PVSIRE_RCE_COMPROBANTES.has(tipoCP)) {
    const bi = parseFloat(BIGravadaDNG);
    const igv = parseFloat(valor);
    if (!isNaN(bi) && !isNaN(igv) && bi < 0 && igv > 0) return 425;
  }
  return E.OK;
}

export function validaValorAdqNG(valor: string | null, tipoCP: string, idProyecto: string): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, '');
}

export function validaValorISCRCE(valor: string | null, tipoCP: string, idProyecto: string): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, '');
}

export function validaValorICBPERRCE(valor: string | null, tipoCP: string): number {
  return validarMontoRCE(valor, tipoCP, '', '');
}

export function validaValorOtrosTribRCE(valor: string | null, tipoCP: string, idProyecto: string): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, '');
}

export function validaValorTotalCPRCE(valor: string | null, tipoCP: string, idProyecto: string): number {
  return validarMontoRCE(valor, tipoCP, idProyecto, '');
}

const LISTA_MES_PERIODO = new Set(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']);

export function validaPeriodoRCE(
  periodo: string | null,
  PERIODO: string,
  fechaEmision: string,
  tipoCP: string
): number {
  if (isNullOrEmpty(periodo)) return ERCE.VACIO_RCE;
  if (periodo!.length !== 6) return ERCE.LONGITUD_RCE;
  if (!/^[0-9]*$/.test(periodo!.substring(0, 6))) return 409;
  if (!LISTA_MES_PERIODO.has(periodo!.substring(4, 6))) return 407;
  if (periodo !== PERIODO) return 408;
  if (tipoCP === '87' && isValidFechaEmisionRCE(fechaEmision)) {
    const fechaYYYY = fechaEmision.substring(6, 10);
    const fechaMM = fechaEmision.substring(3, 5);
    const fechaYYYYMM = fechaYYYY + fechaMM;
    if (periodo !== fechaYYYYMM) return 814;
  }
  return E.OK;
}

function isValidFechaEmisionRCE(fecha: string): boolean {
  if (!fecha || fecha.length !== 10) return false;
  return /^\d{2}\/\d{2}\/\d{4}$/.test(fecha);
}

export function validaFechaEmisionRCE(
  fechaEmision: string | null,
  tipoCP: string,
  numSerie: string,
  PERIODO: string,
  origen: string
): number {
  if (isNullOrEmpty(fechaEmision)) return ERCE.VACIO_RCE;
  if (fechaEmision!.length !== 10) return ERCE.LONGITUD_RCE;
  if (!isValidDate(fechaEmision!)) return 411;

  const parts = fechaEmision!.split('/');
  const fechaYYYYMM = parseInt(parts[2] + parts[1], 10);
  const periodoYYYYMM = parseInt(PERIODO, 10);
  if (fechaYYYYMM > periodoYYYYMM) return 412;

  // An electronic voucher cannot be >= the period unless origin is "3"
  const tiposElectro = new Set(['01', '08', '23', '30', '34', '42', '50', '52', '53', '54']);
  if (origen !== '3' && tiposElectro.has(tipoCP)) {
    const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
    if (cp) {
      const reElec = new RegExp(cp.numSerie.validacionElectronico);
      if (reElec.test(numSerie) && fechaYYYYMM >= periodoYYYYMM) return 412;
    }
  }
  return E.OK;
}

export function validaInconsistencia(valor: string | null): number {
  return isNullOrEmpty(valor) ? E.OK : ERCE.DEBE_IR_VACIO;
}

export function validaRucDeclaranteRCE(ruc: string | null, NUM_RUC: string): number {
  if (isNullOrEmpty(ruc)) return ERCE.VACIO_RCE;
  if (ruc!.length !== 11) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.NUMERICO.test(ruc!)) return ERCE.REGEX_RCE;
  if (ruc !== NUM_RUC) return 405;
  return E.OK;
}

export function validaIdRazonSocialRCE(nombre: string | null): number {
  if (isNullOrEmpty(nombre)) return ERCE.VACIO_RCE;
  if (nombre!.length > 1500) return ERCE.LONGITUD_RCE;
  return E.OK;
}

export function validaMonedaRCE(moneda: string | null): number {
  if (isNullOrEmpty(moneda)) return ERCE.VACIO_RCE;
  if (moneda!.length !== 3) return ERCE.LONGITUD_RCE;
  if (!PVSIRE_REGEX.ALFANUMERICO.test(moneda!)) return ERCE.REGEX_RCE;
  if (!PVSIRE_RCE_MONEDAS.has(moneda!)) return 426;
  return E.OK;
}

export function validaTipoCambioRCE(tipoCambio: string | null, moneda: string, CONTABILIDAD: string): number {
  const monedaVacia = isNullOrEmpty(moneda);
  const tcVacio = isNullOrEmpty(tipoCambio);

  if (CONTABILIDAD !== moneda && monedaVacia && tcVacio) return ERCE.VACIO_RCE;
  if (monedaVacia) return E.OK;
  if (!PVSIRE_RCE_MONEDAS.has(moneda)) return E.OK;

  if (moneda === CONTABILIDAD) {
    if (
      (CONTABILIDAD.toUpperCase() === 'PEN' && moneda.toUpperCase() === 'PEN' && !isNullOrEmpty(tipoCambio)) ||
      (CONTABILIDAD.toUpperCase() === 'USD' && moneda.toUpperCase() === 'USD' && !isNullOrEmpty(tipoCambio))
    ) {
      return 499;
    }
  } else {
    if (isNullOrEmpty(tipoCambio)) return ERCE.VACIO_RCE;
    const tc = parseFloat(tipoCambio!);
    if (isNaN(tc) || tc < 0) return 425;
    const parts = tipoCambio!.split('.');
    if (parts.length !== 2) return ERCE.LONGITUD_RCE;
    if (parts[0].trim() !== '' && !/^[0-9]*$/.test(parts[0].trim())) return ERCE.REGEX_RCE;
    if (parts[1].trim() !== '' && parts[1].length !== 3) return ERCE.LONGITUD_RCE;
    if (!PVSIRE_RCE_PATER_TIPO_CAMBIO_REGEX.test(tipoCambio!)) return 427;
    if (tc === 0) return 427;
  }
  if (CONTABILIDAD.toUpperCase() === 'PEN' && moneda.toUpperCase() === 'PEN' && !isNullOrEmpty(tipoCambio)) {
    return 499;
  }
  if (CONTABILIDAD.toUpperCase() === 'USD' && moneda.toUpperCase() === 'USD' && !isNullOrEmpty(tipoCambio)) {
    return 499;
  }
  return E.OK;
}

const PVSIRE_RCE_PATER_TIPO_CAMBIO_REGEX = /^(?!0\.000)(\d\.\d{3})$/;

const PVSIRE_RCE_TIPOS_CON_VTO = new Set(['14', '46', '50', '51', '52', '53', '54']);
const PVSIRE_RCE_TIPOS_VTO_SIN_14 = new Set(['46', '50', '51', '52', '53', '54']);

export function validaFechaVencimientoRCE(
  fechaVencimiento: string | null,
  tipoCP: string,
  mtoBIGravadoDG: string,
  igvDG: string,
  mtoBIGravadoDGNG: string,
  igvDGNG: string,
  mtoBIGravadoDNG: string,
  igvDNG: string,
  PERIODO: string
): number {
  if (isNullOrEmpty(fechaVencimiento)) {
    if (PVSIRE_RCE_TIPOS_CON_VTO.has(tipoCP)) return 414;
    return E.OK;
  }
  if (fechaVencimiento!.length !== 10) return ERCE.LONGITUD_RCE;
  if (!isValidDate(fechaVencimiento!)) return 413;
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(fechaVencimiento!)) return 411;

  const parts = fechaVencimiento!.split('/');
  const fechaYM = parseInt(parts[2] + parts[1], 10);
  const periodoYM = parseInt(PERIODO, 10);
  // Period + 1 month (for type 14)
  const y = parseInt(PERIODO.substring(0, 4), 10);
  const m = parseInt(PERIODO.substring(4, 6), 10);
  const next = m === 12 ? (y + 1) * 100 + 1 : y * 100 + m + 1;

  if (PVSIRE_RCE_TIPOS_VTO_SIN_14.has(tipoCP) && fechaYM > periodoYM) return 415;
  if (PVSIRE_RCE_TIPOS_CON_VTO.has(tipoCP) && tipoCP === '14' && fechaYM > next) return 417;

  const sum =
    toNum(mtoBIGravadoDG) +
    toNum(igvDG) +
    toNum(mtoBIGravadoDGNG) +
    toNum(igvDGNG) +
    toNum(mtoBIGravadoDNG) +
    toNum(igvDNG);
  if (sum === 0) {
    if (tipoCP === '14') {
      if (fechaYM > next) return 417;
    } else if (fechaYM > periodoYM) {
      return 416;
    }
  } else if (tipoCP === '14') {
    if (fechaYM > next) return 417;
  }
  return E.OK;
}

function toNum(s: string): number {
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

export function validaNroFinalRCE(
  nroFinal: string | null,
  tipoCP: string,
  numCP: string,
  BIGravadoDG: string,
  IGVIPMDG: string,
  BIGravadoDGNG: string,
  IGVIPMDGNG: string,
  BIGravadoDNG: string,
  IGVIPMDNG: string,
  mtoTotalCpTxt: string
): number {
  void mtoTotalCpTxt; // unused: the original RCE receives it but ignores it
  if (isNullOrEmpty(nroFinal) || nroFinal === '0') return E.OK;

  const tipoCP_1 = new Set([
    '00',
    '03',
    '05',
    '06',
    '07',
    '08',
    '11',
    '12',
    '13',
    '14',
    '15',
    '16',
    '18',
    '19',
    '23',
    '28',
    '30',
    '34',
    '35',
    '36',
    '37',
    '55',
    '56',
    '87',
    '88'
  ]);
  const tipoCP_Admitidos = new Set([
    '01',
    '02',
    '03',
    '05',
    '06',
    '07',
    '08',
    '10',
    '12',
    '16',
    '17',
    '18',
    '19',
    '22',
    '23',
    '25',
    '27',
    '28',
    '29',
    '30',
    '32',
    '34',
    '35',
    '36',
    '37',
    '42',
    '43',
    '44',
    '45',
    '46',
    '48',
    '50',
    '51',
    '52',
    '53',
    '54',
    '55',
    '56',
    '64',
    '87',
    '88',
    '89'
  ]);

  const sum =
    toNum(BIGravadoDG) +
    toNum(IGVIPMDG) +
    toNum(BIGravadoDGNG) +
    toNum(IGVIPMDGNG) +
    toNum(BIGravadoDNG) +
    toNum(IGVIPMDNG);

  const permitido = tipoCP_1.has(tipoCP) && !isNullOrEmpty(numCP) && sum === 0;
  if (!permitido) return 421;
  if (nroFinal!.length > 20) return ERCE.LONGITUD_RCE;
  if (tipoCP_Admitidos.has(tipoCP)) {
    if (!/^[0-9]*$/.test(nroFinal!)) return ERCE.REGEX_RCE;
  } else {
    if (!/^[a-zA-Z0-9_(),.-]*$/.test(nroFinal!)) return ERCE.REGEX_RCE;
  }
  return E.OK;
}

export function validaTipoDocIdentidadRCE(tipoDocIdentidad: string | null, tipoCP: string, nroFinal: string): number {
  const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
  if (!cp) return E.OK;
  const tipoCP_1 = new Set([
    '03',
    '05',
    '06',
    '07',
    '08',
    '11',
    '12',
    '13',
    '14',
    '15',
    '16',
    '18',
    '19',
    '23',
    '28',
    '30',
    '34',
    '35',
    '36',
    '37',
    '55',
    '56',
    '87',
    '88'
  ]);
  const condA = tipoCP === '00';
  const condB = tipoCP_1.has(tipoCP) && !!nroFinal && nroFinal.length > 0;
  if (isNullOrEmpty(tipoDocIdentidad)) {
    if (condA || condB) return E.OK;
    return 422;
  }
  if (tipoDocIdentidad!.length !== 1) return ERCE.LONGITUD_RCE;
  if (!/^[a-zA-Z0-9]*$/.test(tipoDocIdentidad!)) return ERCE.REGEX_RCE;
  if (!PVSIRE_RCE_DOC_IDENTIDAD.has(tipoDocIdentidad!)) return 423;
  return E.OK;
}

export function validaNumDocIdentidadRCE(
  numDocIdentidad: string | null,
  tipoCP: string,
  nroFinal: string,
  tipoDocIdentidad: string
): number {
  const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
  if (cp) {
    const tipoCP_1 = new Set([
      '03',
      '05',
      '06',
      '07',
      '08',
      '11',
      '12',
      '13',
      '14',
      '15',
      '16',
      '18',
      '19',
      '23',
      '28',
      '30',
      '34',
      '35',
      '36',
      '37',
      '55',
      '56',
      '87',
      '88'
    ]);
    const condA = tipoCP === '00';
    const condB = tipoCP_1.has(tipoCP) && !!nroFinal && nroFinal.length > 0;
    if (isNullOrEmpty(numDocIdentidad)) {
      if (!condA && !condB) return 422;
      return E.OK;
    }
    const doc = PVSIRE_RCE_DOC_IDENTIDAD.get(tipoDocIdentidad);
    if (!doc) return 423;
    const lenOk = doc.exactitud ? numDocIdentidad!.length === doc.longitud : numDocIdentidad!.length <= doc.longitud;
    if (!lenOk) return ERCE.LONGITUD_RCE;
    const regexOk = doc.numerico ? /^[0-9]*$/.test(numDocIdentidad!) : /^[a-zA-Z0-9]*$/.test(numDocIdentidad!);
    if (!regexOk) return ERCE.REGEX_RCE;
    if ((tipoDocIdentidad === '6' || tipoDocIdentidad === '06') && !isValidRucMod11(numDocIdentidad!)) {
      return 423;
    }
    return E.OK;
  }
  const doc = PVSIRE_RCE_DOC_IDENTIDAD.get(tipoDocIdentidad);
  if (!doc) return E.OK;
  const lenOk = doc.exactitud ? numDocIdentidad!.length === doc.longitud : numDocIdentidad!.length <= doc.longitud;
  if (!lenOk) return ERCE.LONGITUD_RCE;
  const regexOk = doc.numerico ? /^[0-9]*$/.test(numDocIdentidad!) : /^[a-zA-Z0-9]*$/.test(numDocIdentidad!);
  if (!regexOk) return ERCE.REGEX_RCE;
  return E.OK;
}

export function validaRazonSocialClienteRCE(
  razonSocial: string | null,
  tipoDocIdentidad: string,
  nroFinal: string,
  tipoCP: string
): number {
  const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
  if (!cp) return E.OK;
  if (isNullOrEmpty(razonSocial)) {
    if (isNullOrEmpty(tipoDocIdentidad) && isNullOrEmpty(nroFinal)) return 422;
    return E.OK;
  }
  if (razonSocial!.length > 1500) return ERCE.LONGITUD_RCE;
  return E.OK;
}

// In RCE the modified-document fields only apply when tipoCP is NC/ND (07, 08, 87, 88):
// a value on any other type -> 429, empty on NC/ND -> 428.

const EMOD = PVSIRE_RCE_MOD_ERROR_CODES;

export function validaFechaEmisionModRCE(fechaEmision: string | null, codTipoCDP: string, PERIODO: string): number {
  const esNotaCD = PVSIRE_RCE_TIPO_CP_NOTAS.has(codTipoCDP);
  if (esNotaCD) {
    if (isNullOrEmpty(fechaEmision)) return EMOD.MOD_VACIO_OBLIGATORIO;
    if (fechaEmision!.length !== 10) return ERCE.LONGITUD_RCE;
    if (!isValidDate(fechaEmision!)) return EMOD.MOD_FECHA_INVALIDA;
    const parts = fechaEmision!.split('/');
    const fechaYM = parseInt(parts[2] + parts[1], 10);
    const periodoYM = parseInt(PERIODO, 10);
    if (fechaYM > periodoYM) return EMOD.MOD_FECHA_POSTERIOR_PERIODO;
    return E.OK;
  }
  if (!isNullOrEmpty(fechaEmision)) return EMOD.MOD_NO_DEBE_TENER_VALOR;
  return E.OK;
}

export function validaTipoCPModRCE(valor: string | null, tipoCP: string): number {
  const esNotaCD = PVSIRE_RCE_TIPO_CP_NOTAS.has(tipoCP);
  if (esNotaCD) {
    if (isNullOrEmpty(valor)) return EMOD.MOD_VACIO_OBLIGATORIO;
    if (valor!.length !== 2) return ERCE.LONGITUD_RCE;
    if (!/^[a-zA-Z0-9]*$/.test(valor!)) return ERCE.REGEX_RCE;
    if (['02', '03', '12', '13'].includes(valor!)) return EMOD.MOD_TIPO_CP_PROHIBIDO;
    return E.OK;
  }
  if (!isNullOrEmpty(valor)) return EMOD.MOD_NO_DEBE_TENER_VALOR;
  return E.OK;
}

export function validaNumSerieCPModRCE(numSerie: string | null, tipoCP: string, tipoCPMod: string): number {
  const esNotaCD = PVSIRE_RCE_TIPO_CP_NOTAS.has(tipoCP);
  if (esNotaCD) {
    if (isNullOrEmpty(numSerie)) return EMOD.MOD_VACIO_OBLIGATORIO;
    const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCPMod);
    if (!cp) return E.OK;
    const serie = cp.numSerie;
    if (serie.obligatorio && numSerie === '') return ERCE.VACIO_RCE;
    const lenOk = serie.exactitud ? numSerie!.length === serie.longitud : numSerie!.length <= serie.longitud;
    if (!lenOk) return ERCE.LONGITUD_RCE;
    const reElec = new RegExp(serie.validacionElectronico);
    const reFis = new RegExp(serie.validacionFisico);
    if (!reElec.test(numSerie!) && !reFis.test(numSerie!)) return ERCE.REGEX_RCE;
    return E.OK;
  }
  if (!isNullOrEmpty(numSerie)) return EMOD.MOD_NO_DEBE_TENER_VALOR;
  return E.OK;
}

export function validaNumCPModRCE(numCPMod: string | null, tipoCP: string): number {
  const esNotaCD = PVSIRE_RCE_TIPO_CP_NOTAS.has(tipoCP);
  if (esNotaCD) {
    if (isNullOrEmpty(numCPMod)) return EMOD.MOD_VACIO_OBLIGATORIO;
    const cp = PVSIRE_RCE_COMPROBANTES.get(tipoCP);
    if (!cp) return E.OK;
    const numCP = cp.numCp;
    if (numCP.obligatorio && numCPMod === '') return ERCE.VACIO_RCE;
    const lenOk = numCP.exactitud ? numCPMod!.length === numCP.longitud : numCPMod!.length <= numCP.longitud;
    if (!lenOk) return ERCE.LONGITUD_RCE;
    if (!/^[a-zA-Z0-9]*$/.test(numCPMod!)) return ERCE.REGEX_RCE;
    return E.OK;
  }
  if (!isNullOrEmpty(numCPMod)) return EMOD.MOD_NO_DEBE_TENER_VALOR;
  return E.OK;
}
