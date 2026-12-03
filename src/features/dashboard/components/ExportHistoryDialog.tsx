import { useEffect, useState } from 'react';
import { Copy, FolderOpen } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { SIRE_OPPORTUNITY_NAMES } from '@/shared/components/common/dialogs/sire-recommendation';
import { formatCount } from '@/shared/components/shell/format';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { showSuccess, showError } from '@/shared/lib/utils/toast';
import type { ExportHistoryEntry } from '@/core/domain/repositories';
import type { SireOpportunity } from '@/shared/lib/export/sire-filename';

const DATE_FORMAT = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

const shortHash = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-4)}`;

const describeOpportunity = (e: ExportHistoryEntry) => {
  if (!e.opportunity) return '—';
  const name = SIRE_OPPORTUNITY_NAMES[e.opportunity as SireOpportunity];
  const label = name ? `${e.opportunity} — ${name}` : e.opportunity;
  return e.correlative ? `${label} (${e.correlative})` : label;
};

const TH = 'sticky top-0 whitespace-nowrap bg-popover px-2 py-1.5 text-left text-xs font-normal text-muted-foreground';
const TD = 'whitespace-nowrap px-2 py-1 text-xs';

interface ExportHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Lists the latest exports for the active company; the SHA-256 hash proves to SUNAT exactly which file was uploaded
 * in case of a dispute.
 */
export function ExportHistoryDialog({ open, onOpenChange }: ExportHistoryDialogProps) {
  const { company } = useCompany();
  const [entries, setEntries] = useState<ExportHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !company?.id) return;
    setLoading(true);
    RepositoryFactory.getExportHistoryRepository()
      .listByCompany(company.id, 100)
      .then(setEntries)
      .catch(() => showError('No se pudo cargar el historial de exports'))
      .finally(() => setLoading(false));
  }, [open, company?.id]);

  const copyHash = async (hash: string) => {
    await navigator.clipboard.writeText(hash);
    showSuccess('Hash copiado');
  };

  const revealFile = async (filePath: string) => {
    try {
      const { revealItemInDir } = await import('@tauri-apps/plugin-opener');
      await revealItemInDir(filePath);
    } catch {
      showError('No se pudo abrir la carpeta');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[1100px]">
        <DialogHeader>
          <DialogTitle>Historial de exports</DialogTitle>
          <DialogDescription>
            Últimos archivos generados para SUNAT. El hash SHA-256 te permite probar qué archivo se subió en caso de
            impugnación.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] min-h-[120px] overflow-auto">
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Cargando…</p>
          ) : entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aún no hay exports registrados para esta empresa.
            </p>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className={TH}>Fecha</th>
                  <th className={TH}>Tipo</th>
                  <th className={TH}>Período</th>
                  <th className={TH}>Formato</th>
                  <th className={TH}>Oportunidad</th>
                  <th className={`${TH} text-right`}>Filas</th>
                  <th className={TH}>Archivo</th>
                  <th className={TH}>Hash</th>
                  <th className={TH} aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-rule last:border-0 hover:bg-muted/50">
                    <td className={TD}>{DATE_FORMAT.format(e.createdAt)}</td>
                    <td className={TD}>{e.type === 'sales' ? 'Ventas' : 'Compras'}</td>
                    <td className={TD}>{e.period}</td>
                    <td className={TD}>
                      <Badge variant="secondary" className="uppercase">
                        {e.format}
                      </Badge>
                    </td>
                    <td className={TD}>{describeOpportunity(e)}</td>
                    <td className={`${TD} text-right`}>{formatCount(e.recordCount)}</td>
                    <td className={`${TD} max-w-[220px] truncate font-mono`} title={e.fileName}>
                      {e.fileName}
                    </td>
                    <td className={`${TD} font-mono`} title={e.fileHash}>
                      {shortHash(e.fileHash)}
                    </td>
                    <td className={`${TD} text-right`}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        title="Copiar hash"
                        aria-label="Copiar hash"
                        onClick={() => copyHash(e.fileHash)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        title="Mostrar en carpeta"
                        aria-label="Mostrar en carpeta"
                        onClick={() => revealFile(e.filePath)}
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DialogFooter className="items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {formatCount(entries.length)} export{entries.length === 1 ? '' : 's'} de esta empresa
          </span>
          <Button onClick={() => onOpenChange(false)}>Listo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
