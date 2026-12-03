import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

interface UnsavedChangesBarProps {
  changeCount: number;
  onSave: () => void;
  onDiscard: () => void;
  isSaving?: boolean;
}

export function UnsavedChangesBar({ changeCount, onSave, onDiscard, isSaving = false }: UnsavedChangesBarProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="flex items-center gap-1 text-xs font-medium text-warn">
        <AlertTriangle className="h-3.5 w-3.5" />
        {changeCount} cambios sin guardar
      </span>
      <Button variant="outline" onClick={onDiscard} disabled={isSaving}>
        Descartar
      </Button>
      <Button onClick={onSave} disabled={isSaving}>
        Guardar
      </Button>
    </div>
  );
}
