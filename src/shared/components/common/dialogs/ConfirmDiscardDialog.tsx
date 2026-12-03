import { Button } from '@/shared/components/ui/button';
import { NativeAlert } from './NativeAlert';

interface ConfirmDiscardDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDiscardDialog({
  isOpen,
  onOpenChange,
  selectedCount,
  onConfirm,
  onCancel
}: ConfirmDiscardDialogProps) {
  return (
    <NativeAlert
      open={isOpen}
      onOpenChange={onOpenChange}
      title="Confirmar eliminación"
      badge="trash"
      actions={
        <>
          <Button variant="destructive" onClick={onConfirm}>
            Sí, eliminar
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        </>
      }
    >
      <p>
        Estás a punto de eliminar {selectedCount} registro{selectedCount > 1 ? 's' : ''}.
      </p>
      <p className="font-semibold">Esta operación es irreversible.</p>
      <p>¿Estás seguro de que deseas continuar?</p>
    </NativeAlert>
  );
}
