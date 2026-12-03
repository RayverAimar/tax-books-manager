import { CheckCircle2 } from 'lucide-react';
import { Badge } from '@/shared/components/ui/badge';
import type { SireCheck } from '@/core/domain/entities/period.entity';

export function DeclaredTag({ declared, sireCheck }: { declared?: boolean; sireCheck?: SireCheck | null }) {
  if (!declared) return <Badge variant="secondary">Sin declarar</Badge>;
  if (sireCheck && sireCheck.pending > 0) {
    return (
      <Badge variant="warning" title="Hay diferencias con lo que SUNAT registró">
        Declarado · {sireCheck.pending} dif. SIRE
      </Badge>
    );
  }
  return (
    <Badge title={sireCheck ? 'Coincide con lo que SUNAT registró' : undefined}>
      <CheckCircle2 className="h-3 w-3" />
      {sireCheck ? 'Declarado · Conciliado' : 'Declarado'}
    </Badge>
  );
}
