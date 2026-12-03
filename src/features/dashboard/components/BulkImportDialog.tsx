import React, { useRef, useState } from 'react';
import { Upload, FileArchive, Check, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { NativeAlert } from '@/shared/components/common/dialogs/NativeAlert';
import { toast } from 'sonner';
import { showError, showInfo, showSuccess, showWarning } from '@/shared/lib/utils/toast';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { useForeignRucConfirm } from '@/shared/components/common/dialogs/ForeignRucAlert';
import {
  processZipFile,
  checkPeriodCollisions,
  findForeignRucs,
  importValidatedFiles,
  type ZipFileInfo,
  type PeriodCollision,
  type ZipValidationResult
} from '@/shared/lib/import/bulk-zip-import';

// One id for the whole run: each step replaces the previous message instead of stacking.
const PROGRESS_TOAST = 'bulk-import';

const CODE = 'rounded-item bg-muted px-1 py-0.5 font-mono text-2xs';

const REQUIREMENTS = [
  <>
    Debe contener <strong>dos carpetas</strong>: <code className={CODE}>compras</code> y/o{' '}
    <code className={CODE}>ventas</code> (no distingue mayúsculas)
  </>,
  <>
    Dentro de cada carpeta: archivos CSV o TXT con formato <code className={CODE}>YYYYMM.csv</code> o{' '}
    <code className={CODE}>YYYYMM.txt</code>
  </>,
  <>
    Períodos válidos: desde <strong>Agosto 2024 (202408)</strong> hasta el mes actual
  </>,
  <>Los archivos deben tener el formato oficial de SUNAT (40 columnas para ventas, 80 para compras)</>
];

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * ZIP must hold 'compras'/'ventas' folders (case-insensitive) with YYYYMM.csv/.txt files; periods must be >= 202408
 * and not in the future.
 */
export const BulkImportDialog: React.FC<BulkImportDialogProps> = ({ open, onOpenChange }) => {
  const { company } = useCompany();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationResult, setValidationResult] = useState<ZipValidationResult | null>(null);
  const [collisions, setCollisions] = useState<PeriodCollision[]>([]);
  const [showCollisionDialog, setShowCollisionDialog] = useState(false);
  const [currentCollisionIndex, setCurrentCollisionIndex] = useState(0);
  const [collisionDecisions, setCollisionDecisions] = useState<Map<string, 'overwrite' | 'append'>>(new Map());
  const { confirmForeignRuc, alert: foreignRucAlert } = useForeignRucConfirm();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.zip')) {
      showError('Formato de archivo inválido', {
        description: 'Solo se aceptan archivos ZIP (.zip)'
      });
      return;
    }

    setSelectedFile(file);
    setValidationResult(null);
    setCollisions([]);
    setCollisionDecisions(new Map());
  };

  const handleImport = async () => {
    if (!selectedFile || !company) {
      showError('No se ha seleccionado ningún archivo o empresa');
      return;
    }

    setIsProcessing(true);

    try {
      showInfo('Validando archivo ZIP...', { id: PROGRESS_TOAST });
      const zipResult = await processZipFile(selectedFile);

      if (!zipResult.success || !zipResult.validatedFiles || zipResult.validatedFiles.length === 0) {
        toast.dismiss(PROGRESS_TOAST);
        if (zipResult.errors.length > 0) {
          zipResult.errors.forEach((err) => {
            showError(err.error, {
              description: err.filePath ? `Archivo: ${err.filePath}` : undefined,
              duration: 5000
            });
          });
        }
        setIsProcessing(false);
        return;
      }

      setValidationResult(zipResult);

      const others = await findForeignRucs(zipResult.validatedFiles, company.ruc);
      if (!(await confirmForeignRuc(others, company.ruc))) {
        toast.dismiss(PROGRESS_TOAST);
        setIsProcessing(false);
        return;
      }

      showInfo('Verificando períodos existentes...', { id: PROGRESS_TOAST });
      const periodCollisions = await checkPeriodCollisions(zipResult.validatedFiles, company.id);

      if (periodCollisions.length > 0) {
        toast.dismiss(PROGRESS_TOAST);
        setCollisions(periodCollisions);
        setCurrentCollisionIndex(0);
        setShowCollisionDialog(true);
        setIsProcessing(false);
        return;
      }

      await performImport(zipResult.validatedFiles, collisionDecisions);
    } catch (error) {
      showError('Error al procesar el archivo', {
        id: PROGRESS_TOAST,
        description: error instanceof Error ? error.message : 'Error desconocido'
      });
      setIsProcessing(false);
    }
  };

  const handleCollisionDecision = (decision: 'overwrite' | 'append') => {
    const collision = collisions[currentCollisionIndex];
    const key = `${collision.period}-${collision.type}`;

    const newDecisions = new Map(collisionDecisions);
    newDecisions.set(key, decision);
    setCollisionDecisions(newDecisions);

    if (currentCollisionIndex < collisions.length - 1) {
      setCurrentCollisionIndex(currentCollisionIndex + 1);
    } else {
      setShowCollisionDialog(false);
      void proceedWithImport(newDecisions);
    }
  };

  // Decisions are passed in: state set in the same click is not readable yet.
  const proceedWithImport = async (decisions: Map<string, 'overwrite' | 'append'>) => {
    if (!validationResult?.validatedFiles || !company) {
      return;
    }

    setIsProcessing(true);
    await performImport(validationResult.validatedFiles, decisions);
  };

  const performImport = async (files: ZipFileInfo[], decisions: Map<string, 'overwrite' | 'append'>) => {
    if (!company) {
      return;
    }

    try {
      showInfo('Importando datos...', {
        id: PROGRESS_TOAST,
        description: `Procesando ${files.length} archivos`
      });

      const importResult = await importValidatedFiles(files, company.id, decisions);
      const skipped =
        importResult.recordsSkipped > 0
          ? ` ${importResult.recordsSkipped} ya estaban en el libro y no se duplicaron.`
          : '';
      if (!importResult.success && importResult.recordsImported === 0) toast.dismiss(PROGRESS_TOAST);

      if (importResult.errors.length > 0) {
        const errorsToShow = importResult.errors.slice(0, 3);
        errorsToShow.forEach((err) => {
          showError(err.error, {
            description: err.filePath ? `Archivo: ${err.filePath}` : undefined,
            duration: 8000
          });
        });

        if (importResult.errors.length > 3) {
          showWarning(`${importResult.errors.length - 3} errores adicionales`, {
            description: 'Los detalles están registrados en el sistema',
            duration: 8000
          });
        }
      }

      if (importResult.success) {
        showSuccess('Importación completada', {
          id: PROGRESS_TOAST,
          description:
            `${importResult.recordsImported} registros importados de ${importResult.filesProcessed} archivos.` + skipped
        });
        onOpenChange(false);
        resetState();
      } else {
        showWarning('Importación parcial', {
          id: PROGRESS_TOAST,
          description:
            `${importResult.recordsImported} registros importados de ${importResult.filesProcessed} archivos.\n` +
            `${importResult.errors.length} archivo(s) con errores.${skipped}`,
          duration: 10000
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const resetState = () => {
    setSelectedFile(null);
    setValidationResult(null);
    setCollisions([]);
    setCollisionDecisions(new Map());
    setCurrentCollisionIndex(0);
  };

  const handleCancel = () => {
    if (!isProcessing) {
      resetState();
      onOpenChange(false);
    }
  };

  const currentCollision = collisions[currentCollisionIndex];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Importar Datos Históricos</DialogTitle>
            <DialogDescription>
              Importa registros de ventas y compras desde un archivo ZIP estructurado
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold">Requisitos del archivo ZIP:</p>
              <ul className="space-y-1.5 text-xs">
                {REQUIREMENTS.map((requirement, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pos" />
                    <span>{requirement}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Ejemplo de estructura:</p>
              <pre className="rounded-ctl bg-muted p-3 font-mono text-xs leading-snug">
                {`datos-historicos.zip
├── compras/
│   ├── 202408.csv
│   ├── 202409.txt
│   └── 202410.csv
└── ventas/
    ├── 202408.csv
    ├── 202409.txt
    └── 202410.csv`}
              </pre>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold">Seleccionar archivo ZIP</p>
              <div className="flex items-center gap-3 rounded-ctl border border-dashed border-input px-3 py-2.5">
                <FileArchive className="h-4 w-4 shrink-0 text-faint" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{selectedFile ? selectedFile.name : 'Ningún archivo seleccionado'}</p>
                  {selectedFile && (
                    <p className="text-2xs text-muted-foreground">
                      Tamaño: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  )}
                </div>
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isProcessing}>
                  <Upload />
                  {selectedFile ? 'Cambiar…' : 'Seleccionar archivo…'}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip"
                  className="hidden"
                  onChange={handleFileSelect}
                  disabled={isProcessing}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCancel} disabled={isProcessing}>
              Cancelar
            </Button>
            <Button onClick={handleImport} disabled={!selectedFile || isProcessing}>
              {isProcessing ? (
                <>
                  <Loader2 className="animate-spin" />
                  Procesando...
                </>
              ) : (
                <>
                  <Upload />
                  Importar
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {foreignRucAlert}
      {currentCollision && (
        <NativeAlert
          open={showCollisionDialog}
          onOpenChange={setShowCollisionDialog}
          title="Período Existente Detectado"
          actions={
            <>
              <Button onClick={() => handleCollisionDecision('append')}>Agregar a los existentes</Button>
              <Button variant="destructive" onClick={() => handleCollisionDecision('overwrite')}>
                Sobrescribir
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowCollisionDialog(false);
                  setIsProcessing(false);
                  resetState();
                }}
              >
                Cancelar Todo
              </Button>
            </>
          }
        >
          <p>
            El período <strong>{currentCollision.period}</strong> de{' '}
            <strong>{currentCollision.type === 'sales' ? 'ventas' : 'compras'}</strong> ya existe en la base de datos
            con <strong>{currentCollision.existingRecordCount}</strong> registros.
          </p>
          {currentCollision.declared && (
            <p className="font-medium text-warn">
              Ese mes está declarado a SUNAT: cambiarlo puede no coincidir con lo presentado.
            </p>
          )}
          <p className="text-muted-foreground">Agregar solo suma los comprobantes que ese mes todavía no tiene.</p>
          <p className="text-muted-foreground">
            ¿Qué deseas hacer? ({currentCollisionIndex + 1} de {collisions.length})
          </p>
        </NativeAlert>
      )}
    </>
  );
};
