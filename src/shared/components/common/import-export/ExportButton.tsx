import { memo } from 'react';
import { ChevronDown, Download, FileArchive, FileSpreadsheet, FileText } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/shared/components/ui/dropdown-menu';
import { formatShortcut } from '@/shared/components/shell/format';
import { useShortcut } from '../templates/use-shortcut';
import type { ExportFormat } from '@/shared/types/invoice.types';

interface ExportButtonProps {
  onExport: (format: ExportFormat) => void;
  isExporting: boolean;
  disabled?: boolean;
  compact?: boolean;
}

export const ExportButton = memo(function ExportButton({
  onExport,
  isExporting,
  disabled = false,
  compact = false
}: ExportButtonProps) {
  const isDisabled = isExporting || disabled;
  useShortcut('KeyE', () => onExport('zip'), { shift: true, enabled: !isDisabled });
  useShortcut('KeyE', () => onExport('txt'), { alt: true, enabled: !isDisabled });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={isDisabled}
          title={compact ? 'Exportar' : undefined}
          aria-label="Exportar"
          className={compact ? 'shrink-0 gap-0.5 px-1.5' : 'shrink-0'}
        >
          <Download />
          {!compact && 'Exportar'}
          <ChevronDown className="!size-3.5 text-faint" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[250px]">
        <DropdownMenuItem onClick={() => onExport('zip')} className="items-start">
          <FileArchive className="mt-0.5" />
          <span className="flex flex-col">
            <span>ZIP para SUNAT</span>
            <span className="text-2xs opacity-70">Se sube tal cual en SIRE</span>
          </span>
          <DropdownMenuShortcut>{formatShortcut('E', { shift: true })}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport('txt')}>
          <FileText />
          TXT de SIRE
          <DropdownMenuShortcut>{formatShortcut('E', { alt: true })}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onExport('xlsx')}>
          <FileSpreadsheet />
          Excel (XLSX)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport('csv')}>
          <FileText />
          CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
