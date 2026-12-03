import { memo } from 'react';
import { ChevronDown, Upload } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/shared/components/ui/dropdown-menu';
import { formatShortcut } from '@/shared/components/shell/format';
import { useShortcut } from '../templates/use-shortcut';

interface ImportButtonProps {
  onImport: (format: 'csv' | 'txt') => void;
  isImporting: boolean;
  progress?: number;
  disabled?: boolean;
  compact?: boolean;
}

export const ImportButton = memo(function ImportButton({
  onImport,
  isImporting,
  progress = 0,
  disabled = false,
  compact = false
}: ImportButtonProps) {
  const isDisabled = isImporting || disabled;
  useShortcut('KeyI', () => onImport('csv'), { shift: true, enabled: !isDisabled });
  useShortcut('KeyI', () => onImport('txt'), { alt: true, enabled: !isDisabled });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={isDisabled}
          title={compact ? 'Importar' : undefined}
          aria-label="Importar"
          className={compact ? 'shrink-0 gap-0.5 px-1.5' : 'shrink-0'}
        >
          <Upload />
          {isImporting ? (compact ? `${progress}%` : `Importando... ${progress}%`) : !compact && 'Importar'}
          <ChevronDown className="!size-3.5 text-faint" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[200px]">
        <DropdownMenuItem onClick={() => onImport('csv')}>
          Importar CSV
          <DropdownMenuShortcut>{formatShortcut('I', { shift: true })}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onImport('txt')}>
          Importar TXT
          <DropdownMenuShortcut>{formatShortcut('I', { alt: true })}</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
