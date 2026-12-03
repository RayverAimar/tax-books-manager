import { Button } from '@/shared/components/ui/button';
import { NativeAlert } from '../dialogs/NativeAlert';

interface DiscardChangesDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  changesSummary: {
    total: number;
    added: number;
    modified: number;
    deleted: number;
  };
  onDiscard: () => void;
  onSave: () => void;
  onCancel: () => void;
}

export function DiscardChangesDialog({
  isOpen,
  onOpenChange,
  changesSummary,
  onDiscard,
  onSave,
  onCancel
}: DiscardChangesDialogProps) {
  return (
    <NativeAlert
      open={isOpen}
      onOpenChange={onOpenChange}
      title="Cambios sin guardar"
      actions={
        <>
          <Button onClick={onSave}>Guardar</Button>
          <Button variant="outline" onClick={onDiscard}>
            Descartar
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        </>
      }
    >
      <p>
        Tienes {changesSummary.total} cambios sin guardar:
        {changesSummary.added > 0 && ` ${changesSummary.added} agregados,`}
        {changesSummary.modified > 0 && ` ${changesSummary.modified} modificados,`}
        {changesSummary.deleted > 0 && ` ${changesSummary.deleted} eliminados.`}
      </p>
      <p>¿Qué deseas hacer?</p>
    </NativeAlert>
  );
}
