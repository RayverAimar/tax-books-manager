import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('sonner', () => {
  const fn = vi.fn();
  return {
    toast: Object.assign(fn, {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
      loading: vi.fn()
    })
  };
});

import { toast } from 'sonner';
import {
  showSuccess,
  showError,
  showInfo,
  showWarning,
  showLoading,
  showExportSuccess,
  showExportCancelled,
  showExportError,
  createShowInFolderAction,
  exportedRecordsDescription,
  readableDuration
} from '../toast';

describe('toast helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('showSuccess llama sonnerToast.success con duration por defecto', () => {
    showSuccess('ok');
    expect(toast.success).toHaveBeenCalledWith('ok', expect.objectContaining({ duration: 4000 }));
  });

  it('un error corto dura al menos 6 s', () => {
    showError('bad');
    expect(toast.error).toHaveBeenCalledWith('bad', expect.objectContaining({ duration: 6000 }));
  });

  it('un error con una explicación larga dura más, hasta 12 s', () => {
    showError('Error al importar', { description: 'x'.repeat(100) });
    const medium = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][1].duration;
    expect(medium).toBeGreaterThan(9000);
    showError('Error al importar', { description: 'x'.repeat(1000) });
    expect((toast.error as ReturnType<typeof vi.fn>).mock.calls[1][1].duration).toBe(12000);
  });

  it('una advertencia dura al menos 7 s', () => {
    showWarning('warn');
    expect(toast.warning).toHaveBeenCalledWith('warn', expect.objectContaining({ duration: 7000 }));
  });

  it('readableDuration crece con el texto entre el mínimo y 12 s', () => {
    expect(readableDuration(6000, 'corto')).toBe(6000);
    expect(readableDuration(6000, 'x'.repeat(50), 'y'.repeat(50))).toBe(10000);
    expect(readableDuration(6000, 'x'.repeat(5000))).toBe(12000);
  });

  it('un éxito con acción da tiempo de usarla', () => {
    showSuccess('ok', { action: { label: 'Abrir', onClick: () => undefined } });
    expect(toast.success).toHaveBeenCalledWith('ok', expect.objectContaining({ duration: 6000 }));
  });

  it('showInfo dura 4 s', () => {
    showInfo('info');
    expect(toast.info).toHaveBeenCalledWith('info', expect.objectContaining({ duration: 4000 }));
  });

  it('showLoading se delega a sonnerToast.loading', () => {
    showLoading('loading...');
    expect(toast.loading).toHaveBeenCalledWith('loading...');
  });

  it('showExportSuccess dice qué se exportó y adjunta "Mostrar en carpeta"', () => {
    showExportSuccess('CSV exportado', '/tmp/ventas.csv', 'ventas.csv · 2 registros de ventas');
    const [title, options] = (toast.success as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(title).toBe('CSV exportado');
    expect(options.description).toBe('ventas.csv · 2 registros de ventas');
    expect(options.action.label).toBe('Mostrar en carpeta');
  });

  it('exportedRecordsDescription nombra el archivo y cuenta los registros', () => {
    expect(exportedRecordsDescription('/Users/x/LE2099_ventas.zip', 50000, 'sales')).toBe(
      'LE2099_ventas.zip · 50,000 registros de ventas'
    );
    expect(exportedRecordsDescription('C:\\exports\\compras.csv', 1, 'purchases')).toBe(
      'compras.csv · 1 registro de compras'
    );
  });

  it('showExportCancelled emite info', () => {
    showExportCancelled();
    expect(toast.info).toHaveBeenCalled();
  });

  it('showExportError formatea Error', () => {
    showExportError(new Error('boom'));
    expect(toast.error).toHaveBeenCalledWith(
      'Error al generar el archivo',
      expect.objectContaining({ description: 'boom' })
    );
  });

  it('showExportError con valor desconocido', () => {
    showExportError('something');
    expect(toast.error).toHaveBeenCalled();
  });

  it('createShowInFolderAction onClick invoca revealItemInDir', async () => {
    const opener = await import('@tauri-apps/plugin-opener');
    const action = createShowInFolderAction('/tmp/x');
    await action.onClick();
    expect(opener.revealItemInDir).toHaveBeenCalledWith('/tmp/x');
  });
});
