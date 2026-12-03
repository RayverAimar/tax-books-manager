import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { FormRow } from '@/shared/components/common/forms/form-layout';
import { showError, showInfo, showWarning, createShowInFolderAction, showSuccess } from '@/shared/lib/utils/toast';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { createBulkExportZip, type BulkExportFormat, type PeriodExportData } from '@/shared/lib/export/bulk-zip-export';

interface BulkExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Exports every period into a ZIP with compras/ and ventas/ folders, each file named YYYYMM.{format}. */
export const BulkExportDialog: React.FC<BulkExportDialogProps> = ({ open, onOpenChange }) => {
  const { company } = useCompany();
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState('datos-historicos');
  const [format, setFormat] = useState<BulkExportFormat>('csv');

  const handleExport = async () => {
    if (!fileName.trim()) {
      showError('Nombre de archivo requerido', {
        description: 'Por favor ingresa un nombre para el archivo ZIP'
      });
      return;
    }

    if (!company) {
      showError('No hay empresa seleccionada');
      return;
    }

    setIsProcessing(true);

    try {
      showInfo('Cargando períodos...');
      const periodRepo = RepositoryFactory.getPeriodRepository();

      const [salesPeriods, purchasesPeriods] = await Promise.all([
        periodRepo.getAvailablePeriods(company.id, 'sales'),
        periodRepo.getAvailablePeriods(company.id, 'purchases')
      ]);

      const allPeriodCodes = new Set([...salesPeriods.map((p) => p.code), ...purchasesPeriods.map((p) => p.code)]);

      if (allPeriodCodes.size === 0) {
        showWarning('No hay datos para exportar', {
          description: 'No se encontraron registros de ventas o compras'
        });
        setIsProcessing(false);
        return;
      }

      showInfo(`Cargando datos de ${allPeriodCodes.size} períodos...`);
      const salesRepo = RepositoryFactory.getSalesRepository();
      const purchasesRepo = RepositoryFactory.getPurchasesRepository();

      const periodsData: PeriodExportData[] = [];
      for (const periodCode of Array.from(allPeriodCodes)) {
        const [salesRecords, purchaseRecords] = await Promise.all([
          salesRepo.getAll(company.id, periodCode),
          purchasesRepo.getAll(company.id, periodCode)
        ]);

        periodsData.push({
          period: periodCode,
          salesRecords,
          purchaseRecords
        });
      }

      showInfo('Generando archivo ZIP...');
      const zipResult = await createBulkExportZip(periodsData, format);

      if (!zipResult.success || !zipResult.zipBlob) {
        if (zipResult.errors.length > 0) {
          showError('Error al generar el archivo', {
            description: zipResult.errors[0]
          });
        }
        setIsProcessing(false);
        return;
      }

      const zipFileName = `${fileName}.zip`;
      const filePath = await save({
        defaultPath: zipFileName,
        filters: [
          {
            name: 'ZIP',
            extensions: ['zip']
          }
        ]
      });

      if (!filePath) {
        setIsProcessing(false);
        return;
      }

      const arrayBuffer = await zipResult.zipBlob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      await writeFile(filePath, uint8Array);

      showSuccess('Exportación completada', {
        description:
          `${zipResult.periodsExported} períodos exportados ` +
          `(${zipResult.salesFilesCreated} ventas, ${zipResult.purchasesFilesCreated} compras)`,
        action: createShowInFolderAction(filePath),
        duration: 5000
      });

      onOpenChange(false);
      setFileName('datos-historicos');
      setFormat('csv');
    } catch (error) {
      showError('Error al generar el archivo', {
        description: error instanceof Error ? error.message : 'Error desconocido'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = () => {
    if (!isProcessing) {
      setFileName('datos-historicos');
      setFormat('csv');
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Exportar Datos Históricos</DialogTitle>
          <DialogDescription>
            Exporta todos tus registros de ventas y compras en un archivo ZIP estructurado
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1 rounded-ctl bg-muted p-3 text-xs text-muted-foreground">
            <p className="text-sm font-semibold text-foreground">El archivo ZIP contendrá:</p>
            <p>
              Carpeta <strong className="font-semibold text-foreground">compras/</strong> con todos los registros de
              compras
            </p>
            <p>
              Carpeta <strong className="font-semibold text-foreground">ventas/</strong> con todos los registros de
              ventas
            </p>
            <p>Archivos separados por período (YYYYMM.{format})</p>
            <p>Formato oficial SUNAT</p>
          </div>

          <FormRow label="Nombre del archivo" htmlFor="filename">
            <div className="flex items-center gap-1.5">
              <Input
                id="filename"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="datos-historicos"
                disabled={isProcessing}
              />
              <span className="text-sm text-muted-foreground">.zip</span>
            </div>
          </FormRow>

          <FormRow label="Formato de archivos">
            <Tabs value={format} onValueChange={(value) => setFormat(value as BulkExportFormat)}>
              <TabsList aria-label="Formato de archivos" className="flex w-full">
                <TabsTrigger value="csv" disabled={isProcessing} className="flex-1">
                  CSV · separado por comas
                </TabsTrigger>
                <TabsTrigger value="txt" disabled={isProcessing} className="flex-1">
                  TXT · texto plano
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </FormRow>

          <p className="text-xs text-muted-foreground">
            Archivo resultante: <strong className="font-semibold text-foreground">{fileName}.zip</strong> · Formato de
            archivos internos: <strong className="font-semibold text-foreground">.{format}</strong>
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleExport} disabled={!fileName.trim() || isProcessing}>
            {isProcessing ? (
              <>
                <Loader2 className="animate-spin" />
                Generando...
              </>
            ) : (
              <>
                <Download />
                Exportar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
