import { useEffect, useState } from 'react';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { formatCount } from '@/shared/components/shell/format';
import type { SireOpportunity } from '@/shared/lib/export/sire-filename';
import type { InvoiceType } from '@/shared/types/invoice.types';
import {
  nextAdjustmentCorrelative,
  normalizeCorrelative,
  recommendSireOpportunity,
  SIRE_OPPORTUNITY_NAMES,
  type SireRecommendation
} from './sire-recommendation';

export interface SireExportOptionsResult {
  opportunity: SireOpportunity;
  correlative?: string;
}

interface SireExportOptionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (result: SireExportOptionsResult) => void;
  type: InvoiceType;
  periodCode: string;
  declared: boolean;
  format: 'zip' | 'txt';
  recordCount: number;
}

const OPPORTUNITY_HINTS: Record<SireOpportunity, string> = {
  '01': 'Confirmas la propuesta de SUNAT tal cual. Úsalo solo si tus datos son idénticos.',
  '02': 'Subes tu registro completo en lugar de la propuesta de SUNAT.',
  '03': 'Corriges un periodo que ya enviaste. Lleva un correlativo de ajuste.',
  '04': 'Ajuste de un periodo anterior a SIRE, en formato general. Lleva correlativo.',
  '05': 'Ajuste de un periodo anterior a SIRE, en formato simplificado. Lleva correlativo.'
};

const OPPORTUNITY_CODES = Object.keys(OPPORTUNITY_HINTS) as SireOpportunity[];

const REQUIRES_CORRELATIVE: SireOpportunity[] = ['03', '04', '05'];

const FORMAT_LABELS = { zip: 'ZIP para SUNAT', txt: 'TXT de SIRE' } as const;

export function SireExportOptionsDialog({
  open,
  onOpenChange,
  onConfirm,
  type,
  periodCode,
  declared,
  format,
  recordCount
}: SireExportOptionsDialogProps) {
  const companyId = useCompany().company?.id;
  const [recommendation, setRecommendation] = useState<SireRecommendation | null>(null);
  const [nextCorrelative, setNextCorrelative] = useState('01');
  const [opportunity, setOpportunity] = useState<SireOpportunity>('02');
  const [correlative, setCorrelative] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRecommendation(null);
    setError(null);
    const load = companyId
      ? RepositoryFactory.getExportHistoryRepository()
          .listForPeriod(companyId, type, periodCode)
          .catch(() => [])
      : Promise.resolve([]);
    load.then((history) => {
      if (cancelled) return;
      const next = recommendSireOpportunity(history, { type, periodCode, declared });
      setNextCorrelative(nextAdjustmentCorrelative(history, type, periodCode));
      setRecommendation(next);
      setOpportunity(next.opportunity);
      setCorrelative(next.correlative ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [open, companyId, type, periodCode, declared]);

  const needsCorrelative = REQUIRES_CORRELATIVE.includes(opportunity);

  const selectOpportunity = (code: SireOpportunity) => {
    setOpportunity(code);
    setError(null);
    if (REQUIRES_CORRELATIVE.includes(code) && !correlative) setCorrelative(nextCorrelative);
  };

  const padCorrelative = () => {
    const normalized = normalizeCorrelative(correlative);
    if (normalized) setCorrelative(normalized);
  };

  const handleConfirm = () => {
    if (!needsCorrelative) {
      onConfirm({ opportunity });
      onOpenChange(false);
      return;
    }
    const normalized = normalizeCorrelative(correlative);
    if (!normalized) {
      setError('Ingresa un correlativo entre 01 y 99');
      return;
    }
    setCorrelative(normalized);
    setError(null);
    onConfirm({ opportunity, correlative: normalized });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>Opciones de exportación SIRE</DialogTitle>
          <DialogDescription>
            Elige el tipo de envío. El nombre del archivo incluye este código y SUNAT lo usa para clasificar el
            registro.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-5 min-h-0 flex-1 space-y-3 overflow-y-auto px-5">
          <Label id="sire-opportunity-label">Oportunidad</Label>
          <div role="radiogroup" aria-labelledby="sire-opportunity-label" className="-mx-2 space-y-0.5">
            {OPPORTUNITY_CODES.map((code) => (
              <label
                key={code}
                className="flex cursor-pointer items-start gap-2.5 rounded-ctl px-2 py-1.5 transition-colors
                  hover:bg-muted/60 has-[:checked]:bg-muted"
              >
                <input
                  type="radio"
                  name="sire-opportunity"
                  value={code}
                  checked={opportunity === code}
                  onChange={() => selectOpportunity(code)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-control
                    shadow-control peer-checked:bg-primary peer-checked:shadow-none peer-focus-visible:ring-[3px]
                    peer-focus-visible:ring-ring/40 peer-checked:after:h-1.5 peer-checked:after:w-1.5
                    peer-checked:after:rounded-full peer-checked:after:bg-primary-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="w-5 text-muted-foreground">{code}</span>
                    <span>{SIRE_OPPORTUNITY_NAMES[code]}</span>
                    {recommendation?.opportunity === code && <Badge>Recomendado</Badge>}
                  </span>
                  <span className="block pl-7 text-xs text-muted-foreground">{OPPORTUNITY_HINTS[code]}</span>
                </span>
              </label>
            ))}
          </div>

          <p className="rounded-ctl bg-tint px-3 py-2 text-xs text-tint-foreground">
            {recommendation ? recommendation.reason : 'Revisando los envíos anteriores de este periodo…'}
          </p>

          {needsCorrelative && (
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
              <Label htmlFor="correlative" className="text-right">
                Correlativo (2 dígitos)
              </Label>
              <Input
                id="correlative"
                value={correlative}
                onChange={(e) => setCorrelative(e.target.value.replace(/\D/g, '').slice(0, 2))}
                onBlur={padCorrelative}
                placeholder="01"
                maxLength={2}
                inputMode="numeric"
                aria-invalid={error ? true : undefined}
                className="w-[72px]"
              />
              <p className="col-start-2 text-xs text-muted-foreground">
                Número de ajuste para este período. El primer ajuste posterior es 01, el segundo 02, etc.
              </p>
              {error && (
                <p role="alert" className="col-start-2 text-xs text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Exportando {FORMAT_LABELS[format]} · {PeriodUtils.formatPeriodLabel(periodCode)} ·{' '}
            {formatCount(recordCount)} {recordCount === 1 ? 'registro' : 'registros'}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={!recommendation}>
              Generar archivo
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
