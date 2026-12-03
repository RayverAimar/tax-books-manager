import { memo, useCallback, useState } from 'react';
import { CheckCircle2, FileCheck2 } from 'lucide-react';
import { Switch } from '@/shared/components/ui/switch';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { showSuccess, showError } from '@/shared/lib/utils/toast';
import { formatShortcut } from '@/shared/components/shell/format';
import { useShortcut } from './templates/use-shortcut';
import type { InvoiceType } from '@/shared/types/invoice.types';
import type { SireCheck } from '@/core/domain/entities/period.entity';
import { SireReconcileDialog } from './dialogs/SireReconcileDialog';

export function useDeclaredState(type: InvoiceType) {
  const { company } = useCompany();
  const { period, toggleDeclared } = usePeriod();
  const [isToggling, setIsToggling] = useState(false);
  const isDeclared = Boolean(type === 'sales' ? period?.salesDeclared : period?.purchasesDeclared);
  const sireCheck = (type === 'sales' ? period?.salesSireCheck : period?.purchasesSireCheck) ?? null;

  const toggle = useCallback(async () => {
    if (!company || !period) return;
    const label = PeriodUtils.formatPeriodLabel(period.code);
    try {
      setIsToggling(true);
      await toggleDeclared(company.id, type);
      showSuccess(isDeclared ? 'Periodo desmarcado' : 'Periodo marcado como declarado', {
        description: isDeclared ? `${label} ya no figura como declarado.` : `${label} figura como declarado a SUNAT.`
      });
    } catch {
      showError('Error', { description: 'No se pudo actualizar el estado del periodo' });
    } finally {
      setIsToggling(false);
    }
  }, [company, period, toggleDeclared, type, isDeclared]);

  return { period, isDeclared, sireCheck, isToggling, toggle };
}

interface DeclaredToggleProps {
  type: InvoiceType;
  disabled?: boolean;
  compact?: boolean;
}

export const DeclaredToggle = memo(function DeclaredToggle({
  type,
  disabled = false,
  compact = false
}: DeclaredToggleProps) {
  const { period, isDeclared, isToggling, toggle } = useDeclaredState(type);
  useShortcut('KeyD', () => void toggle(), { enabled: Boolean(period) && !disabled && !isToggling });

  if (!period) return null;

  return (
    <label
      className="flex shrink-0 cursor-pointer items-center gap-1.5 px-1 text-xs text-muted-foreground transition-colors
        hover:text-foreground"
      title={`Marcar el periodo como declarado a SUNAT (${formatShortcut('D')})`}
    >
      <Switch checked={isDeclared} onCheckedChange={() => void toggle()} disabled={disabled || isToggling} />
      {isDeclared && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
      <span className={cn(isDeclared && 'font-medium text-foreground', compact && 'sr-only')}>Declarado</span>
    </label>
  );
});

function sireStatus(check: SireCheck | null): string {
  if (!check) return 'Sube lo que registró SIRE para confirmar que coincide con tu libro.';
  const day = check.checkedAt.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
  return check.pending === 0
    ? `Conciliado con SIRE el ${day}.`
    : `${check.pending} ${check.pending === 1 ? 'diferencia' : 'diferencias'} con SIRE por revisar (${day}).`;
}

export const DeclaredStrip = memo(function DeclaredStrip({
  type,
  onReconciled
}: {
  type: InvoiceType;
  onReconciled?: () => void;
}) {
  const { period, isDeclared, sireCheck, isToggling, toggle } = useDeclaredState(type);
  const [reconciling, setReconciling] = useState(false);
  if (!period || !isDeclared) return null;

  return (
    <div
      className="flex h-[34px] shrink-0 items-center gap-2 border-b border-warn-line bg-warn-bg px-3 text-xs text-warn"
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      <span
        className="truncate"
        title="Si importas, editas o eliminas registros, el periodo se marcará como no declarado."
      >
        <b className="font-semibold">{PeriodUtils.formatPeriodLabel(period.code)} está declarado a SUNAT.</b>{' '}
        {sireStatus(sireCheck)}
      </span>
      <div className="flex-1" />
      <Button variant="outline" size="sm" onClick={() => setReconciling(true)} data-tour="sire-check">
        <FileCheck2 />
        {sireCheck ? 'Volver a conciliar' : 'Conciliar con SIRE'}
      </Button>
      <Button variant="outline" size="sm" onClick={() => void toggle()} disabled={isToggling}>
        Desmarcar
      </Button>
      <SireReconcileDialog
        open={reconciling}
        onOpenChange={setReconciling}
        type={type}
        periodCode={period.code}
        onApplied={onReconciled}
      />
    </div>
  );
});
