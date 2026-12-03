import { Calculator, Trash2, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { formatCount, formatShortcut } from '@/shared/components/shell/format';

export type ColumnsMode = 'essential' | 'all';

interface DataTableToolbarProps {
  columnsMode: ColumnsMode;
  onColumnsModeChange: (mode: ColumnsMode) => void;
  allColumnsCount: number;
  resultCount: number;
  isFiltered: boolean;
  onClearFilter: () => void;
  selectedRows: number;
  onDiscardSelected?: () => void;
  onShowKeyColumns?: () => void;
}

export function DataTableToolbar({
  columnsMode,
  onColumnsModeChange,
  allColumnsCount,
  resultCount,
  isFiltered,
  onClearFilter,
  selectedRows,
  onDiscardSelected,
  onShowKeyColumns
}: DataTableToolbarProps) {
  return (
    <div
      className="flex h-[34px] shrink-0 items-center gap-2.5 overflow-hidden whitespace-nowrap border-b bg-background
        px-3 text-xs"
    >
      <span className="text-muted-foreground">Columnas</span>
      <Tabs value={columnsMode} onValueChange={(mode) => onColumnsModeChange(mode as ColumnsMode)}>
        <TabsList>
          <TabsTrigger value="essential">Esenciales</TabsTrigger>
          <TabsTrigger value="all">Todas ({allColumnsCount})</TabsTrigger>
        </TabsList>
      </Tabs>
      {onShowKeyColumns && (
        <Button
          variant="ghost"
          size="sm"
          data-tour="key-columns"
          onClick={onShowKeyColumns}
          title="Ir a Base imponible, % IGV, IGV y Total: las columnas con las que el contador cuadra el IGV"
        >
          <Calculator />
          Columnas del contador
          <span aria-hidden className="flex h-3 overflow-hidden rounded-[3px] ring-1 ring-border">
            <span className="w-2 bg-key-cell" />
            <span className="w-2 bg-key-strong" />
            <span className="w-2 bg-primary" />
          </span>
        </Button>
      )}
      {/* A hint that does not fit wraps to a hidden second line instead of being cut. */}
      <div className="flex h-[18px] min-w-0 flex-1 flex-wrap items-center overflow-hidden">
        <span className="h-full w-0" />
        {!isFiltered && selectedRows === 0 && (
          <span data-testid="scope-hint" className="text-muted-foreground">
            Serie y número quedan fijos · doble clic edita · clic derecho para más opciones
          </span>
        )}
      </div>
      {isFiltered && (
        <>
          <Badge>{formatCount(resultCount)} resultados</Badge>
          <Button variant="ghost" size="sm" onClick={onClearFilter} className="text-muted-foreground">
            <X />
            Limpiar filtro
          </Button>
        </>
      )}
      {selectedRows > 0 && (
        <>
          <span>
            <b className="font-semibold">{formatCount(selectedRows)}</b>{' '}
            {selectedRows === 1 ? 'seleccionado' : 'seleccionados'}
          </span>
          {onDiscardSelected && (
            <Button
              variant="outline"
              size="sm"
              onClick={onDiscardSelected}
              className="text-destructive"
              title={`Descartar los registros seleccionados (${formatShortcut('⌫')})`}
            >
              <Trash2 />
              Descartar {formatCount(selectedRows)} registro{selectedRows === 1 ? '' : 's'}
              <span className="text-2xs text-faint">{formatShortcut('⌫')}</span>
            </Button>
          )}
        </>
      )}
    </div>
  );
}
