import { Card } from '@/shared/components/ui/card';
import { formatSoles } from '@/shared/components/shell/format';
import { DeclaredTag } from './DeclaredTag';
import type { SireCheck } from '@/core/domain/entities/period.entity';

interface PeriodHeadlineProps {
  periodLabel: string;
  salesTotal: number;
  purchasesTotal: number;
  salesVat: number;
  purchasesVat: number;
  salesDeclared?: boolean;
  purchasesDeclared?: boolean;
  salesSireCheck?: SireCheck | null;
  purchasesSireCheck?: SireCheck | null;
}

const LABEL = 'text-xs text-muted-foreground';

export function PeriodHeadline({
  periodLabel,
  salesTotal,
  purchasesTotal,
  salesVat,
  purchasesVat,
  salesDeclared,
  purchasesDeclared,
  salesSireCheck,
  purchasesSireCheck
}: PeriodHeadlineProps) {
  const net = salesTotal - purchasesTotal;
  return (
    <Card className="grid grid-cols-[1.2fr_1fr_1fr] divide-x">
      <div data-tour="igv" className="p-4">
        <div className={LABEL}>IGV por pagar · {periodLabel}</div>
        <div className="mt-1 whitespace-nowrap text-[clamp(20px,2vw,28px)] font-semibold leading-tight">
          {formatSoles(salesVat - purchasesVat)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          Débito {formatSoles(salesVat)} – crédito {formatSoles(purchasesVat)}
        </div>
      </div>
      <div className="p-4">
        <div className={LABEL}>Balance neto</div>
        <div className="mt-1 whitespace-nowrap text-base font-semibold">{formatSoles(net)}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {net >= 0 ? 'Ganancia' : 'Pérdida'} · ventas menos compras
        </div>
      </div>
      <div className="p-4">
        <div className={LABEL}>Declaración a SUNAT</div>
        <div className="mt-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            Ventas <DeclaredTag declared={salesDeclared} sireCheck={salesSireCheck} />
          </div>
          <div className="flex items-center justify-between">
            Compras <DeclaredTag declared={purchasesDeclared} sireCheck={purchasesSireCheck} />
          </div>
        </div>
      </div>
    </Card>
  );
}
