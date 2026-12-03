/** RUCs in an import that are not the company's own: a sign the file belongs to another taxpayer. */
export function foreignRucs(records: { ruc?: string | null }[], companyRuc: string): string[] {
  const found = new Set<string>();
  for (const record of records) {
    const ruc = record.ruc?.trim();
    if (ruc && ruc !== companyRuc) found.add(ruc);
  }
  return [...found];
}
