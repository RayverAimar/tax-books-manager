import { toast as sonnerToast } from 'sonner';
import { formatCount } from '@/shared/components/shell/format';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { fileNameOf } from './file-name';

interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

interface ToastOptions {
  /** Same id replaces the previous toast, so a multi-step task shows one evolving message. */
  id?: string | number;
  description?: string;
  action?: ToastAction;
  duration?: number;
}

const SUCCESS_DURATION = 4000;
const ACTION_DURATION = 6000;
const MAX_DURATION = 12000;

/** Reading time: ~60 ms per character over a base, clamped between `min` and 12 s. */
export function readableDuration(min: number, ...texts: (string | undefined)[]): number {
  const chars = texts.reduce((sum, text) => sum + (text?.length ?? 0), 0);
  return Math.min(MAX_DURATION, Math.max(min, 4000 + chars * 60));
}

/** Success: 4 s, or 6 s with an action so there is time to use it. */
export function showSuccess(message: string, options?: ToastOptions) {
  return sonnerToast.success(message, {
    id: options?.id,
    description: options?.description,
    action: options?.action,
    duration: options?.duration ?? (options?.action ? ACTION_DURATION : SUCCESS_DURATION)
  });
}

/** Error: at least 6 s, longer for longer messages, up to 12 s. */
export function showError(message: string, options?: ToastOptions) {
  return sonnerToast.error(message, {
    id: options?.id,
    description: options?.description,
    action: options?.action,
    duration: options?.duration ?? readableDuration(6000, message, options?.description)
  });
}

export function showInfo(message: string, options?: ToastOptions) {
  return sonnerToast.info(message, {
    id: options?.id,
    description: options?.description,
    action: options?.action,
    duration: options?.duration ?? SUCCESS_DURATION
  });
}

/** Warning: at least 7 s, longer for longer messages, up to 12 s. */
export function showWarning(message: string, options?: ToastOptions) {
  return sonnerToast.warning(message, {
    id: options?.id,
    description: options?.description,
    action: options?.action,
    duration: options?.duration ?? readableDuration(7000, message, options?.description)
  });
}

export function showLoading(message: string) {
  return sonnerToast.loading(message);
}

/** "Mostrar en carpeta" action of the export toasts. */
export function createShowInFolderAction(filePath: string): ToastAction {
  return {
    label: 'Mostrar en carpeta',
    onClick: async () => {
      try {
        const { revealItemInDir } = await import('@tauri-apps/plugin-opener');
        await revealItemInDir(filePath);
      } catch {
        showError('No se pudo abrir la carpeta');
      }
    }
  };
}

/** "ventas_202510.zip · 5,000 registros de ventas". */
export function exportedRecordsDescription(filePath: string, count: number, type: InvoiceType): string {
  const records = `${formatCount(count)} registro${count === 1 ? '' : 's'}`;
  return `${fileNameOf(filePath)} · ${records} de ${type === 'sales' ? 'ventas' : 'compras'}`;
}

export function showExportSuccess(title: string, filePath: string, description: string) {
  return showSuccess(title, { description, action: createShowInFolderAction(filePath) });
}

export function showExportCancelled() {
  return showInfo('Exportación cancelada');
}

export function showExportError(error: unknown) {
  // Special case: SireValidationError (PVSIRE parity).
  if (error instanceof Error && error.name === 'SireValidationError') {
    type PvsireIssue = { field: string; code: number; position?: number; message: string };
    type PvsireRowResult = { row: number; result: { ok: boolean; errors: PvsireIssue[] } };
    type PvsireValidation = { totalErrors: number; rowResults: PvsireRowResult[] };
    const validation = (error as Error & { validation?: PvsireValidation }).validation;
    if (validation && validation.totalErrors > 0) {
      const lines: string[] = [];
      let count = 0;
      for (const { row, result } of validation.rowResults) {
        if (!result.ok) {
          for (const e of result.errors) {
            if (count >= 3) break;
            lines.push(`Fila ${row} • ${e.field} (PVSIRE ${e.code}): ${e.message}`);
            count++;
          }
        }
        if (count >= 3) break;
      }
      const more = validation.totalErrors - count;
      if (more > 0) lines.push(`...y ${more} errores más`);
      return showError(`Validación PVSIRE: ${validation.totalErrors} errores`, {
        description: lines.join('\n')
      });
    }
  }
  const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
  return showError('Error al generar el archivo', {
    description: errorMessage
  });
}
