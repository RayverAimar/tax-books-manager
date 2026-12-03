import type { ExportHistoryEntry } from '@/core/domain/repositories';
import type { SireOpportunity } from '@/shared/lib/export/sire-filename';
import type { InvoiceType } from '@/shared/types/invoice.types';

type HistoryItem = Pick<ExportHistoryEntry, 'type' | 'period' | 'opportunity' | 'correlative' | 'createdAt'>;

export const SIRE_OPPORTUNITY_NAMES: Record<SireOpportunity, string> = {
  '01': 'Acepta propuesta',
  '02': 'Reemplaza propuesta',
  '03': 'Ajustes posteriores',
  '04': 'Ajustes anteriores — formato general',
  '05': 'Ajustes anteriores — formato simplificado'
};

export interface SireRecommendation {
  opportunity: SireOpportunity;
  correlative?: string;
  reason: string;
}

const FIRST_SEND_REASON = 'Primer envío de este periodo: subes tu registro completo en lugar de la propuesta de SUNAT.';

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatDate = (d: Date) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;

const forPeriod = (history: HistoryItem[], type: InvoiceType, periodCode: string) =>
  history.filter((e) => e.type === type && e.period === periodCode);

export function nextAdjustmentCorrelative(history: HistoryItem[], type: InvoiceType, periodCode: string): string {
  const highest = forPeriod(history, type, periodCode)
    .filter((e) => e.opportunity === '03')
    .map((e) => parseInt(e.correlative ?? '', 10))
    .filter((n) => Number.isFinite(n))
    .reduce((max, n) => Math.max(max, n), 0);
  return pad2(Math.min(highest + 1, 99));
}

export function normalizeCorrelative(raw: string): string | null {
  const digits = raw.replace(/\D/g, '').slice(0, 2);
  if (!digits || /^0+$/.test(digits)) return null;
  return digits.padStart(2, '0');
}

export function recommendSireOpportunity(
  history: HistoryItem[],
  { type, periodCode, declared }: { type: InvoiceType; periodCode: string; declared: boolean }
): SireRecommendation {
  const entries = forPeriod(history, type, periodCode);
  const firstSends = entries
    .filter((e) => e.opportunity === '01' || e.opportunity === '02')
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  if (!declared && firstSends.length === 0) {
    return { opportunity: '02', reason: FIRST_SEND_REASON };
  }

  const sentOn = firstSends[0] ? ` el ${formatDate(firstSends[0].createdAt)}` : '';
  return {
    opportunity: '03',
    correlative: nextAdjustmentCorrelative(history, type, periodCode),
    reason: `Este periodo ya se envió${sentOn}: un cambio ahora es un ajuste posterior.`
  };
}
