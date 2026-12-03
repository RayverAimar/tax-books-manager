import { useEffect, useState } from 'react';
import { Download, AlertCircle, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { getVersion } from '@tauri-apps/api/app';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/common/dialogs/AppIcon';

type Stage = 'idle' | 'downloading' | 'installing' | 'error';

export function UpdateChecker() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [currentVersion, setCurrentVersion] = useState<string>('');
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState({ downloaded: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [u, v] = await Promise.all([check(), getVersion()]);
        if (cancelled) return;
        if (u?.available) {
          setUpdate(u);
          setCurrentVersion(v);
          setOpen(true);
        }
      } catch (err) {
        // Silent on purpose: offline, no release published or endpoint down must not interrupt the user.
        console.warn('[UpdateChecker] check failed:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;

  const handleInstall = async () => {
    setStage('downloading');
    setError(null);
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          setProgress({ downloaded: 0, total: event.data.contentLength ?? 0 });
        } else if (event.event === 'Progress') {
          setProgress((prev) => ({
            ...prev,
            downloaded: prev.downloaded + event.data.chunkLength
          }));
        } else if (event.event === 'Finished') {
          setStage('installing');
        }
      });
      // relaunch() restarts the process; nothing runs after it.
      await relaunch();
    } catch (err) {
      setStage('error');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLater = () => {
    setOpen(false);
  };

  const progressPct = progress.total > 0 ? Math.round((progress.downloaded / progress.total) * 100) : 0;
  const downloadedMB = (progress.downloaded / 1_048_576).toFixed(1);
  const totalMB = progress.total > 0 ? (progress.total / 1_048_576).toFixed(1) : '?';

  return (
    <Dialog open={open} onOpenChange={stage === 'idle' ? setOpen : undefined}>
      <DialogContent
        className="gap-3 sm:max-w-[540px] [&>button:last-child]:hidden"
        onInteractOutside={(e) => stage !== 'idle' && e.preventDefault()}
      >
        <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-4">
          <AppIcon className="h-16 w-16" />
          <div className="min-w-0 space-y-3">
            <div>
              <DialogTitle className="text-base">Nueva versión disponible</DialogTitle>
              <DialogDescription className="text-xs">
                v{currentVersion} → <b className="font-semibold text-foreground">v{update.version}</b>
              </DialogDescription>
            </div>

            <p className="text-xs">
              La aplicación se actualizará automáticamente. Guarda los cambios abiertos antes de continuar.
            </p>

            {update.body && (
              <div className="max-h-48 overflow-y-auto rounded-ctl bg-muted p-3">
                <div
                  className={
                    'text-xs text-muted-foreground ' +
                    '[&_h1]:mb-1 [&_h1]:mt-0 [&_h1]:text-xs [&_h1]:font-semibold [&_h1]:text-foreground ' +
                    '[&_h2]:mb-1 [&_h2]:mt-2 [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:text-foreground ' +
                    '[&_h2:first-child]:mt-0 [&_h3]:mb-1 [&_h3]:mt-0 [&_h3]:text-xs [&_h3]:font-semibold ' +
                    '[&_h3]:text-foreground [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4 [&_li]:my-0.5 ' +
                    '[&_code]:rounded-item [&_code]:bg-background [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-2xs ' +
                    '[&_a]:text-primary [&_a]:underline'
                  }
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{update.body}</ReactMarkdown>
                </div>
              </div>
            )}

            {stage === 'downloading' && (
              <div className="space-y-1.5">
                <div
                  className="h-1 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-primary transition-all duration-150 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Download className="h-3 w-3" />
                    Descargando…
                  </span>
                  <span>
                    {downloadedMB} / {totalMB} MB ({progressPct}%)
                  </span>
                </div>
              </div>
            )}

            {stage === 'installing' && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Instalando actualización y reiniciando…
              </p>
            )}

            {stage === 'error' && error && (
              <div role="alert" className="flex gap-2 rounded-ctl bg-neg-bg p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <p className="font-semibold">No se pudo actualizar</p>
                  <p>{error}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {(stage === 'downloading' || stage === 'installing') && 'No cierres la aplicación'}
          </span>
          <div className="flex gap-2">
            {stage === 'idle' && (
              <>
                <Button type="button" variant="outline" onClick={handleLater}>
                  Más tarde
                </Button>
                <Button type="button" onClick={handleInstall}>
                  <Download />
                  Actualizar ahora
                </Button>
              </>
            )}
            {stage === 'error' && (
              <>
                <Button type="button" variant="outline" onClick={handleLater}>
                  Cerrar
                </Button>
                <Button type="button" onClick={handleInstall}>
                  Reintentar
                </Button>
              </>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
