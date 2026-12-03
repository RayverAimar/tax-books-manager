/**
 * Decodes file bytes, detecting UTF-8 (with or without BOM) vs Windows-1252.
 *
 * Common Peruvian accounting systems (Concar, ContaSIS, Excel ES on Windows) export
 * Windows-1252/Latin-1, and forcing UTF-8 would silently turn accents into replacement
 * characters. Tries strict UTF-8 first and falls back to Windows-1252 on invalid bytes.
 */
export function decodeFileBytes(bytes: Uint8Array): { text: string; encoding: 'utf-8' | 'windows-1252' } {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { text, encoding: 'utf-8' };
  } catch {
    const text = new TextDecoder('windows-1252').decode(bytes);
    return { text, encoding: 'windows-1252' };
  }
}
