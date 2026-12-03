import React, { memo } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { downloadSunatPeriodReport, type PeriodSummaryData } from '@/shared/lib/export/pdf-export';
import { showInfo, showError, showExportSuccess, exportedRecordsDescription } from '@/shared/lib/utils/toast';
import { calculateSalesVatBreakdown, calculatePurchasesVatBreakdown } from '@/shared/lib/utils/invoice-calculations';
import { nextPaint } from '@/shared/lib/utils/next-paint';
import { formatShortcut } from '@/shared/components/shell/format';
import { useShortcut } from '../templates/use-shortcut';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';

type BookInvoices = SalesInvoice[] | PurchaseInvoice[];

interface ExportPDFButtonProps {
  /** Reads the full period only when the report is requested. */
  loadInvoices: () => Promise<BookInvoices>;
  onCalculateData: (invoices: BookInvoices) => PeriodSummaryData | undefined;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  disabled?: boolean;
  compact?: boolean;
}

export const ExportPDFButton = memo(function ExportPDFButton({
  loadInvoices,
  onCalculateData,
  variant = 'outline',
  size = 'default',
  className,
  disabled = false,
  compact = false
}: ExportPDFButtonProps) {
  const [isExporting, setIsExporting] = React.useState(false);

  const handleExportPDF = async () => {
    if (isExporting) return;
    setIsExporting(true);
    // Let the "Descargando..." button repaint before the (synchronous) jsPDF work begins.
    await nextPaint();

    try {
      const invoices = await loadInvoices();
      const data = onCalculateData(invoices);

      if (!data) {
        showError('Error', {
          description: 'No hay datos para exportar'
        });
        return;
      }

      const vatBreakdown =
        data.registryType === 'RVIE'
          ? calculateSalesVatBreakdown(invoices as SalesInvoice[])
          : calculatePurchasesVatBreakdown(invoices as PurchaseInvoice[]);

      const dataWithBreakdown: PeriodSummaryData = {
        ...data,
        totals: {
          ...data.totals,
          vatBreakdown: vatBreakdown
        }
      };

      const filePath = await downloadSunatPeriodReport(dataWithBreakdown);

      if (filePath) {
        showExportSuccess(
          'Reporte PDF descargado',
          filePath,
          exportedRecordsDescription(filePath, invoices.length, data.registryType === 'RVIE' ? 'sales' : 'purchases')
        );
      } else {
        showInfo('Exportación cancelada');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      showError('Error al generar el archivo', {
        description: errorMessage
      });
    } finally {
      setIsExporting(false);
    }
  };

  useShortcut('KeyP', () => void handleExportPDF(), { enabled: !disabled });

  return (
    <Button
      variant={variant}
      title={`Descargar reporte del periodo en PDF (${formatShortcut('P')})`}
      aria-label="PDF"
      size={compact ? 'icon' : size}
      onClick={handleExportPDF}
      disabled={disabled || isExporting}
      className={cn('shrink-0', className)}
    >
      {isExporting && compact ? <Loader2 className="animate-spin" /> : <FileText />}
      {!compact && (isExporting ? 'Descargando...' : 'PDF')}
    </Button>
  );
});
