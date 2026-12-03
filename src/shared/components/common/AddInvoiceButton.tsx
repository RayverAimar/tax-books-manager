import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { formatShortcut } from '@/shared/components/shell/format';
import { useShortcut } from './templates/use-shortcut';

interface AddInvoiceButtonProps<FormData> {
  label: string;
  dialogTitle: string;
  dialogDescription: string;
  FormComponent: React.ComponentType<{
    onSubmit: (data: FormData) => void;
    onCancel?: () => void;
  }>;
  onSubmit: (data: FormData) => void;
  disabled?: boolean;
  shortcut?: boolean;
  compact?: boolean;
}

export const AddInvoiceButton = React.memo(function AddInvoiceButton<FormData>({
  label,
  dialogTitle,
  dialogDescription,
  FormComponent,
  onSubmit,
  disabled = false,
  shortcut = false,
  compact = false
}: AddInvoiceButtonProps<FormData>) {
  const [isOpen, setIsOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useShortcut('KeyN', () => setIsOpen(true), { enabled: shortcut && !disabled });

  const handleSubmit = (data: FormData) => {
    onSubmit(data);
    setIsOpen(false);
    setShowForm(false);
  };

  React.useEffect(() => {
    if (!isOpen) {
      setShowForm(false);
      return;
    }
    const frame = requestAnimationFrame(() => setShowForm(true));
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        disabled={disabled}
        size={compact ? 'icon' : 'default'}
        aria-label={label}
        className="shrink-0"
        title={shortcut ? `${label} (${formatShortcut('N')})` : compact ? label : undefined}
      >
        <Plus />
        {!compact && label}
      </Button>

      {isOpen && (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="flex max-h-[90vh] max-w-[920px] flex-col gap-0 p-0">
            <DialogHeader className="px-5 pt-5">
              <DialogTitle>{dialogTitle}</DialogTitle>
              <DialogDescription>{dialogDescription}</DialogDescription>
            </DialogHeader>
            <div className="overflow-y-auto px-5 py-5">
              {showForm ? (
                <FormComponent onSubmit={handleSubmit} onCancel={() => setIsOpen(false)} />
              ) : (
                <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                  Cargando formulario...
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}) as <FormData>(props: AddInvoiceButtonProps<FormData>) => React.ReactElement;
