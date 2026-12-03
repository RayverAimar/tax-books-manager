import { Button } from '@/shared/components/ui/button';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { NativeAlert } from './NativeAlert';

interface DeclaredPeriodWarningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  periodCode: string;
  operationType: 'import' | 'edit' | 'delete';
}

const OPERATION_LABELS: Record<DeclaredPeriodWarningDialogProps['operationType'], string> = {
  import: 'importar datos',
  edit: 'editar un registro',
  delete: 'eliminar un registro'
};

export function DeclaredPeriodWarningDialog({
  open,
  onOpenChange,
  onConfirm,
  periodCode,
  operationType
}: DeclaredPeriodWarningDialogProps) {
  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  return (
    <NativeAlert
      open={open}
      onOpenChange={onOpenChange}
      title="Periodo Declarado a SUNAT"
      actions={
        <>
          <Button onClick={handleConfirm}>Continuar de todas formas</Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
        </>
      }
    >
      <p>
        El periodo <span className="font-semibold">{PeriodUtils.formatPeriodLabel(periodCode)}</span> ha sido marcado
        como declarado a SUNAT.
      </p>
      <p>
        Estás intentando <span className="font-semibold">{OPERATION_LABELS[operationType]}</span> en este periodo.
      </p>
      <p className="rounded-ctl border border-warn-line bg-warn-bg p-2.5 text-left text-warn">
        <span className="font-semibold">Importante:</span> Si continúas, el periodo se marcará automáticamente como{' '}
        <span className="font-semibold">no declarado</span>, ya que los datos declarados habrán cambiado.
      </p>
      <p className="text-muted-foreground">
        Verifica que esta modificación no afecte tus declaraciones ante SUNAT antes de continuar.
      </p>
    </NativeAlert>
  );
}
