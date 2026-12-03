export interface HeaderProfile {
  aliases: Readonly<Record<string, string>>;
  ignored: readonly string[];
  proposal: { columns: number; shared: number };
}

export interface ColumnResolution {
  columns: (string | null)[];
  hasHeader: boolean;
  missing: string[];
  unknown: string[];
  error?: string;
}

interface HeaderMapping {
  sunatHeader: string;
}

export function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// SUNAT fills these columns or they are free-use: a file may not include them.
const OPTIONAL_HEADER = /^(CLU\d+|SIRE_AUTO_\d+)$/;

export const SALES_HEADER_PROFILE: HeaderProfile = {
  aliases: {
    'razon social': 'ID',
    'igv / ipm': 'IGV / IPM DG',
    'tipo cambio': 'Tipo de Cambio'
  },
  ignored: [
    'tipo de nota',
    'est. comp',
    'est. comp.',
    'valor fob embarcado',
    'valor op gratuitas',
    'tipo operacion',
    'dam / cp',
    'clu'
  ],
  proposal: { columns: 40, shared: 33 }
};

export const PURCHASE_HEADER_PROFILE: HeaderProfile = {
  aliases: {
    'id proyecto operadores': 'ID Proyecto Operadores/Participes',
    'car orig/ ind e o i': 'CAR Orig',
    detraccion: 'SIRE_AUTO_38',
    'tipo de nota': 'SIRE_AUTO_39',
    'est. comp': 'SIRE_AUTO_40',
    'est. comp.': 'SIRE_AUTO_40',
    incal: 'SIRE_AUTO_41'
  },
  ignored: [],
  proposal: { columns: 80, shared: 80 }
};

function dropTrailingEmpty(row: readonly string[]): string[] {
  // Many SUNAT TXT files end each line with "|", leaving an empty trailing column.
  return row.length > 1 && row[row.length - 1].trim() === '' ? row.slice(0, -1) : [...row];
}

function looksLikeHeaderRow(row: readonly string[], known: ReadonlySet<string>): boolean {
  return row.some((cell) => known.has(normalizeHeader(cell)));
}

export function resolveColumns(
  firstRow: readonly string[],
  mappings: readonly HeaderMapping[],
  profile?: HeaderProfile
): ColumnResolution {
  const expected = mappings.map((m) => m.sunatHeader);
  const byNormalized = new Map(expected.map((h) => [normalizeHeader(h), h]));
  const ignored = new Set(profile?.ignored ?? []);
  const known = new Set([...byNormalized.keys(), ...Object.keys(profile?.aliases ?? {}), ...ignored]);

  if (!looksLikeHeaderRow(firstRow, known)) {
    return resolveByPosition(firstRow.length, expected, profile);
  }

  const row = dropTrailingEmpty(firstRow);
  const seen = new Set<string>();
  const unknown: string[] = [];

  const columns = row.map((raw) => {
    const key = normalizeHeader(raw);
    const canonical = byNormalized.get(key) ?? profile?.aliases[key];
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      return canonical;
    }
    if (!ignored.has(key) && key !== '') unknown.push(raw.trim());
    return null;
  });

  const missing = expected.filter((h) => !seen.has(h) && !OPTIONAL_HEADER.test(h));
  return { columns, hasHeader: true, missing, unknown };
}

function resolveByPosition(width: number, expected: string[], profile?: HeaderProfile): ColumnResolution {
  const fits = (n: number) => width === n || width === n + 1;

  if (fits(expected.length)) {
    return { columns: [...expected, null].slice(0, width), hasHeader: false, missing: [], unknown: [] };
  }
  if (profile && fits(profile.proposal.columns)) {
    const columns = Array.from({ length: width }, (_, i) => (i < profile.proposal.shared ? expected[i] : null));
    return { columns, hasHeader: false, missing: [], unknown: [] };
  }

  const accepted = profile ? `${expected.length} o ${profile.proposal.columns}` : `${expected.length}`;
  return {
    columns: [],
    hasHeader: false,
    missing: [],
    unknown: [],
    error: `El archivo no tiene cabecera y trae ${width} columnas; se esperaban ${accepted}`
  };
}
