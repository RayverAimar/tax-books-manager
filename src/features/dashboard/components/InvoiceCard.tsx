import { Package, ReceiptText } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { formatCount, formatShortcut } from '@/shared/components/shell/format';
import type { InvoiceType } from '@/shared/types/invoice.types';

interface InvoiceCardProps {
  type: InvoiceType;
  title: string;
  description: string;
  recordCount: number;
  onOpen: () => void;
}

export function InvoiceCard({ type, title, description, recordCount, onOpen }: InvoiceCardProps) {
  const Icon = type === 'sales' ? ReceiptText : Package;
  return (
    <div className="flex flex-col gap-1 p-4">
      <div className="flex items-center gap-2 font-semibold">
        <Icon className="h-4 w-4 text-primary" />
        {title}
      </div>
      <div className="text-muted-foreground">{description}</div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-lg font-semibold">{formatCount(recordCount)}</span>
        <span className="text-xs text-muted-foreground">registros</span>
      </div>
      <div className="mt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpen}
          title={`Abrir ${title} (${formatShortcut(type === 'sales' ? '1' : '2')})`}
        >
          Abrir
          <span className="text-faint">{formatShortcut(type === 'sales' ? '1' : '2')}</span>
        </Button>
      </div>
    </div>
  );
}
