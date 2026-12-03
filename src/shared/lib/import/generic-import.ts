import Papa from 'papaparse';
import type { ImportResult, ImportOptions } from './import-types';
import type { SupportedDataType } from '@/shared/types/common.types';
import { resolveColumns, type HeaderProfile } from './sunat-headers';

export interface ImportFieldMapping {
  sunatHeader: string;
  tsField: string;
  dataType: SupportedDataType;
}

export interface ExtendedImportOptions extends ImportOptions {
  generateId?: () => number;
  postProcess?: <T>(record: Partial<T>) => void;
  /** May return warnings to show the user. */
  validateRecord?: <T>(record: Partial<T>, rowNumber: number) => string[] | void;
  strictColumnCheck?: boolean;
  /** SIRE proposal column names and the width of its headerless TXT. */
  headerProfile?: HeaderProfile;
}

export function createImporter<T>(mappings: readonly ImportFieldMapping[], options: ExtendedImportOptions = {}) {
  const {
    requiredColumns = [],
    dateColumns = [],
    numberColumns = [],
    skipEmptyRows = true,
    strictColumnCheck = false,
    generateId,
    postProcess,
    validateRecord,
    headerProfile
  } = options;

  const sharedOptions = {
    requiredColumns,
    dateColumns,
    numberColumns,
    skipEmptyRows,
    strictColumnCheck,
    generateId,
    postProcess,
    validateRecord,
    headerProfile
  };

  return {
    fromCSV: async (content: string): Promise<ImportResult<T>> =>
      importFromDelimited<T>(content, ',', mappings, sharedOptions),
    fromTXT: async (content: string): Promise<ImportResult<T>> =>
      importFromDelimited<T>(content, '|', mappings, sharedOptions)
  };
}

function importFromDelimited<T>(
  content: string,
  delimiter: string,
  mappings: readonly ImportFieldMapping[],
  options: ExtendedImportOptions
): Promise<ImportResult<T>> {
  return new Promise((resolve) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const data: T[] = [];

    if (!content || content.trim().length === 0) {
      resolve({
        success: false,
        data: [],
        errors: ['El archivo está vacío'],
        warnings: []
      });
      return;
    }

    Papa.parse<string[]>(content.replace(/^\uFEFF/, ''), {
      delimiter,
      header: false,
      skipEmptyLines: options.skipEmptyRows,
      complete: (parseResult) => {
        if (parseResult.errors.length > 0) {
          parseResult.errors.forEach((error) => {
            errors.push(`Error de parsing en línea ${(error.row ?? 0) + 1}: ${error.message}`);
          });
        }

        const firstRow = parseResult.data[0] ?? [];
        if (firstRow.length === 0) {
          errors.push('No se pudieron leer las columnas del archivo');
          resolve({ success: false, data: [], errors, warnings });
          return;
        }

        const resolution = resolveColumns(firstRow, mappings, options.headerProfile);
        const columnErrors: string[] = [];
        if (resolution.error) columnErrors.push(resolution.error);
        if (resolution.missing.length > 0) {
          columnErrors.push(`Columnas faltantes (${resolution.missing.length}): ${resolution.missing.join(', ')}`);
        }
        if (options.strictColumnCheck && resolution.unknown.length > 0) {
          columnErrors.push(
            `Columnas extra no soportadas (${resolution.unknown.length}): ${resolution.unknown.join(', ')}`
          );
        }
        if (columnErrors.length > 0) {
          resolve({ success: false, data: [], errors: [...errors, ...columnErrors], warnings });
          return;
        }

        const columnIndex = new Map<string, number>();
        resolution.columns.forEach((header, i) => {
          if (header) columnIndex.set(header, i);
        });
        const dataRows = resolution.hasHeader ? parseResult.data.slice(1) : parseResult.data;
        const firstDataLine = resolution.hasHeader ? 2 : 1;

        let skippedRows = 0;

        dataRows.forEach((row, index) => {
          try {
            const record: Partial<T> = {} as Partial<T>;
            const recordMap = record as Record<string, string | number | null>;

            mappings.forEach((mapping) => {
              const position = columnIndex.get(mapping.sunatHeader);
              const csvValue = position === undefined ? undefined : row[position];
              const fieldName = mapping.tsField;

              if (!fieldName) {
                return;
              }

              if (!csvValue || csvValue.trim() === '') {
                recordMap[fieldName] = null;
                return;
              }

              const trimmedValue = csvValue.trim();

              switch (mapping.dataType) {
                case 'date': {
                  const dateMatch = trimmedValue.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                  if (dateMatch && dateMatch[3] === '0001') {
                    // SUNAT writes 01/01/0001 when the document has no such date.
                    recordMap[fieldName] = null;
                  } else if (dateMatch) {
                    const [, day, month, year] = dateMatch;
                    recordMap[fieldName] = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
                  } else {
                    recordMap[fieldName] = trimmedValue;
                  }
                  break;
                }

                case 'integer': {
                  // SUNAT uses a decimal comma in some fields. Unparseable values become null with a warning:
                  // coercing them to 0 would pass invalid amounts to SIRE as real zeros.
                  const normalized = trimmedValue.replace(/[\s,]/g, '');
                  if (!/^-?\d+$/.test(normalized)) {
                    recordMap[fieldName] = null;
                    warnings.push(
                      `Fila ${index + firstDataLine}: valor no numérico en "${mapping.sunatHeader}" → "${trimmedValue}"`
                    );
                    break;
                  }
                  recordMap[fieldName] = parseInt(normalized, 10);
                  break;
                }

                case 'float': {
                  // Replace only the decimal comma, not thousands separators. SIRE writes negatives as "- 12.00".
                  const normalized = trimmedValue.replace(/^-\s+/, '-').replace(/,/g, '.');
                  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
                    recordMap[fieldName] = null;
                    warnings.push(
                      `Fila ${index + firstDataLine}: valor no numérico en "${mapping.sunatHeader}" → "${trimmedValue}"`
                    );
                    break;
                  }
                  recordMap[fieldName] = parseFloat(normalized);
                  break;
                }

                case 'string':
                default:
                  recordMap[fieldName] = trimmedValue;
                  break;
              }
            });

            if (options.postProcess) {
              options.postProcess(record);
            }

            if (options.validateRecord) {
              const rowNumber = index + firstDataLine;
              const validationWarnings = options.validateRecord(record, rowNumber);
              if (validationWarnings && validationWarnings.length > 0) {
                warnings.push(...validationWarnings);
              }
            }

            if (options.generateId) {
              recordMap.id = options.generateId();
            } else if (!recordMap.id) {
              recordMap.id = `imported-${Date.now()}-${index}`;
            }

            (recordMap as Record<string, unknown>).createdAt = new Date();
            (recordMap as Record<string, unknown>).updatedAt = new Date();

            data.push(record as T);
          } catch (error) {
            skippedRows++;
            const rowNumber = index + firstDataLine;
            const errorMsg = error instanceof Error ? error.message : String(error);
            warnings.push(`Fila ${rowNumber}: Error al procesar - ${errorMsg}`);
          }
        });

        if (skippedRows > 0) {
          warnings.push(`⚠️ ${skippedRows} filas no se pudieron importar. Revisa la consola para más detalles.`);
        }

        if (data.length === 0) {
          errors.push('No se encontraron datos válidos en el archivo');
          resolve({
            success: false,
            data: [],
            errors,
            warnings
          });
          return;
        }

        resolve({
          success: errors.length === 0,
          data,
          errors,
          warnings
        });
      },
      error: (error: Error) => {
        resolve({
          success: false,
          data: [],
          errors: [`Error al parsear archivo: ${error.message}`],
          warnings: []
        });
      }
    });
  });
}
