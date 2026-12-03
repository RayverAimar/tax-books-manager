import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { formatCount } from '@/shared/components/shell/format';
import type { InvoiceType } from '@/shared/types/invoice.types';

interface ImportConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (action: 'replace' | 'append' | 'cancel') => void | Promise<void>;
  existingCount: number;
  newCount: number;
  type: InvoiceType;
}

export const ImportConfirmationDialog: React.FC<ImportConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  existingCount,
  newCount,
  type
}) => {
  const typeName = type === 'sales' ? 'ventas' : 'compras';

  const handleAction = (action: 'replace' | 'append' | 'cancel') => {
    const result = onConfirm(action);
    if (result instanceof Promise) {
      result.then(() => {
        if (action !== 'cancel') {
          onClose();
        }
      });
    } else {
      if (action !== 'cancel') {
        onClose();
      }
    }
  };

  const plural = (n: number) => (n !== 1 ? 's' : '');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleAction('cancel')}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Confirmar Importación</DialogTitle>
          <DialogDescription>
            Se han encontrado {formatCount(existingCount)} registro{plural(existingCount)} existente
            {plural(existingCount)} en el periodo actual
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5 rounded-ctl bg-muted p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Registros existentes:</span>
            <span>{formatCount(existingCount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Nuevos registros a importar:</span>
            <span>{formatCount(newCount)}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
            <span className="font-normal text-muted-foreground">Total después de reemplazar:</span>
            <span>{formatCount(newCount)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span className="font-normal text-muted-foreground">Total después de agregar:</span>
            <span>{formatCount(existingCount + newCount)}</span>
          </div>
        </div>

        {existingCount > 0 && (
          <div className="flex gap-2 rounded-ctl bg-neg-bg p-3 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              <strong>Reemplazar</strong> eliminará todos los {formatCount(existingCount)} registro
              {plural(existingCount)} existente{plural(existingCount)} de {typeName} y los reemplazará con los{' '}
              {formatCount(newCount)} nuevo{plural(newCount)} importado{plural(newCount)}. Esta acción no se puede
              deshacer.
            </p>
          </div>
        )}

        <p className="text-sm text-muted-foreground">¿Qué deseas hacer?</p>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleAction('cancel')}>
            Cancelar
          </Button>
          <Button variant="outline" onClick={() => handleAction('append')}>
            Agregar a los existentes
          </Button>
          <Button variant="destructive" onClick={() => handleAction('replace')}>
            Reemplazar todo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
