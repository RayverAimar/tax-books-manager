import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn()
  })
}));

const handleExport = vi.fn();
vi.mock('@/shared/hooks/useExport', () => ({ useExport: () => ({ handleExport, isExporting: false }) }));

const useCompanyMock = vi.fn();
const usePeriodMock = vi.fn();
vi.mock('@/core/presentation/contexts/company.context', () => ({ useCompany: () => useCompanyMock() }));
vi.mock('@/core/presentation/contexts/period.context', () => ({ usePeriod: () => usePeriodMock() }));
vi.mock('@/shared/components/shell/ShellContext', () => ({
  useShell: () => ({
    periods: { sales: [], purchases: [] },
    reloadPeriods: vi.fn().mockResolvedValue(undefined),
    sidebarOpen: true,
    toggleSidebar: vi.fn(),
    openSettings: vi.fn(),
    openHistory: vi.fn(),
    goToPeriod: vi.fn()
  })
}));

const repo = {
  getAll: vi.fn(),
  getById: vi.fn(),
  findPage: vi.fn(),
  summarize: vi.fn(),
  findIds: vi.fn(),
  replacePeriodRecords: vi.fn(),
  updateFields: vi.fn(),
  deleteMany: vi.fn(),
  create: vi.fn()
};

let observedWidth: number | null = null;
class FakeResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    if (observedWidth !== null) {
      this.callback([{ contentRect: { width: observedWidth } } as ResizeObserverEntry], this as never);
    }
  }
  disconnect() {}
  unobserve() {}
}
vi.stubGlobal('ResizeObserver', FakeResizeObserver);
vi.mock('@/core/infrastructure/repositories/repository.factory', () => ({
  RepositoryFactory: {
    getSalesRepository: () => repo,
    getPurchasesRepository: () => repo,
    getPeriodRepository: () => ({ getAvailablePeriods: vi.fn().mockResolvedValue([]), setDeclared: vi.fn() }),
    getAnalyticsRepository: () => ({ getTaxSummary: vi.fn().mockResolvedValue(null) })
  }
}));

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { InvoiceListPage } from '../InvoiceListPage';
import { INVOICE_FIELDS } from '@/shared/components/common/data-table/invoice-fields';
import { aCompany, aSalesInvoice } from '@/test/helpers/factories';
import { buildSalesCsv } from '@/test/helpers/csv';
import { open } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import type { SalesInvoice } from '@/features/sales/types/sales.types';

function MyForm({ onSubmit }: { onSubmit: (data: SalesInvoice) => void }) {
  return (
    <button type="button" onClick={() => onSubmit(aSalesInvoice())}>
      Enviar formulario
    </button>
  );
}

function renderPage(rows: SalesInvoice[]) {
  repo.findPage.mockResolvedValue(rows);
  repo.getAll.mockResolvedValue(rows);
  repo.summarize.mockResolvedValue({ count: rows.length, totals: { totalAmount: 118 * rows.length } });
  repo.findIds.mockResolvedValue(rows.map((r) => r.id));
  return render(
    <InvoiceListPage
      type="sales"
      title="Registro de Ventas"
      addButtonLabel="Agregar Venta"
      dialogTitle="Nuevo"
      dialogDescription="x"
      FormComponent={MyForm}
      transformFormData={(d) => d}
    />
  );
}

describe('InvoiceListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    observedWidth = null;
    window.innerWidth = 1440;
    repo.updateFields.mockResolvedValue(undefined);
    useCompanyMock.mockReturnValue({ company: aCompany() });
    usePeriodMock.mockReturnValue({
      selectedPeriod: '202401',
      period: { code: '202401', salesDeclared: false, purchasesDeclared: false },
      loadPeriod: vi.fn(),
      toggleDeclared: vi.fn()
    });
  });

  it('un periodo vacío ofrece importar o agregar', async () => {
    renderPage([]);
    expect(await screen.findByText('No hay registros para mostrar')).toBeInTheDocument();
    expect(screen.getByText('Importar CSV...')).toBeInTheDocument();
    expect(screen.getByText('Enero 2024 · 0 registros')).toBeInTheDocument();
  });

  it('importar pregunta antes de reemplazar aunque el conteo en pantalla siga en 0', async () => {
    renderPage([]);
    await screen.findByText('No hay registros para mostrar');
    // The database already has rows the screen has not loaded yet (slow or failed first load).
    repo.summarize.mockResolvedValue({ count: 5, totals: {} });
    vi.mocked(open).mockResolvedValue('/descargas/ventas.csv');
    vi.mocked(readFile).mockResolvedValue(
      new TextEncoder().encode(buildSalesCsv([{ ruc: aCompany().ruc, period: '202401', voucherNumber: '1' }]))
    );

    fireEvent.click(screen.getByText('Importar CSV...'));

    expect(await screen.findByRole('button', { name: 'Reemplazar todo' })).toBeInTheDocument();
    expect(repo.replacePeriodRecords).not.toHaveBeenCalled();
  });

  it('al hacer clic en una fila el inspector muestra el comprobante', async () => {
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002', customerName: 'OTRO' })]);
    fireEvent.click(await screen.findByText('OTRO'));
    expect(screen.getByText('F001-00000002')).toBeInTheDocument();
    expect(screen.getByText('Fila 2 de 2 · Enero 2024')).toBeInTheDocument();
  });

  it('editar desde el inspector guarda por la vía validada', async () => {
    renderPage([aSalesInvoice()]);
    fireEvent.click(await screen.findByText('CLIENTE EJEMPLO'));
    fireEvent.click(screen.getByRole('button', { name: /Editar/ }));
    fireEvent.change(screen.getByLabelText(/Apellidos Nombres/), { target: { value: 'NUEVO NOMBRE' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() =>
      expect(repo.updateFields).toHaveBeenCalledWith(
        1,
        '202401',
        1,
        expect.objectContaining({ customerName: 'NUEVO NOMBRE' })
      )
    );
  });

  it('el inspector no guarda un valor que SUNAT rechaza', async () => {
    renderPage([aSalesInvoice()]);
    fireEvent.click(await screen.findByText('CLIENTE EJEMPLO'));
    fireEvent.click(screen.getByRole('button', { name: /Editar/ }));
    fireEvent.change(screen.getByLabelText('Nro Doc Identidad'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(screen.getByText(/editando/)).toBeInTheDocument());
    expect(repo.updateFields).not.toHaveBeenCalled();
  });

  it('con varias filas seleccionadas el inspector suma la selección', async () => {
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002' })]);
    await screen.findAllByText('CLIENTE EJEMPLO');
    fireEvent.click(screen.getByLabelText('Seleccionar todo'));
    expect(await screen.findByText('2 registros')).toBeInTheDocument();
    expect(screen.getByText('S/ 236.00', { selector: 'aside *' })).toBeInTheDocument();
  });

  it('muestra todas las columnas SUNAT por defecto', async () => {
    renderPage([aSalesInvoice()]);
    expect(await screen.findByRole('tab', { name: /Todas/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'CAR SUNAT' })).toBeInTheDocument();
  });

  it('con la ventana angosta el inspector empieza oculto y se puede abrir', async () => {
    window.innerWidth = 1200;
    renderPage([aSalesInvoice()]);
    fireEvent.click(await screen.findByText('CLIENTE EJEMPLO'));
    expect(screen.queryByText('F001-00000001')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar inspector' }));
    expect(screen.getByText('F001-00000001')).toBeInTheDocument();
  });

  it('"Ver detalle" del menú contextual abre el inspector con la fila', async () => {
    window.innerWidth = 1200;
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002', customerName: 'OTRO' })]);
    fireEvent.contextMenu(await screen.findByText('OTRO'));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Ver detalle/ }));
    expect(await screen.findByText('F001-00000002')).toBeInTheDocument();
    expect(screen.getByText('Fila 2 de 2 · Enero 2024')).toBeInTheDocument();
  });

  it('doble clic en la casilla de una fila abre el inspector con ella', async () => {
    window.innerWidth = 1200;
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002', customerName: 'OTRO' })]);
    await screen.findByText('OTRO');
    fireEvent.doubleClick(screen.getAllByLabelText('Seleccionar fila')[1].closest('td')!);
    expect(screen.getByText('F001-00000002')).toBeInTheDocument();
  });

  it('"Copiar fila" copia todos los campos en orden SUNAT, separados por tabulaciones', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage([aSalesInvoice()]);
    fireEvent.contextMenu(await screen.findByText('CLIENTE EJEMPLO'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Copiar fila' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const fields = (writeText.mock.calls[0][0] as string).split('\t');
    expect(fields).toHaveLength(INVOICE_FIELDS.sales.length);
    const at = (name: string) => fields[INVOICE_FIELDS.sales.findIndex((f) => f.field === name)];
    expect(at('customerName')).toBe('CLIENTE EJEMPLO');
    expect(at('issueDate')).toBe('15/01/2024');
    expect(toast.success).toHaveBeenCalledWith('Fila copiada', expect.anything());
  });

  it('"Copiar valor" copia el valor de la celda pulsada', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage([aSalesInvoice()]);
    fireEvent.contextMenu(await screen.findByText('CLIENTE EJEMPLO'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Copiar valor' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('CLIENTE EJEMPLO'));
  });

  it('"Descartar registro" pide confirmación y elimina solo esa fila', async () => {
    repo.deleteMany.mockResolvedValue(undefined);
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002', customerName: 'OTRO' })]);
    fireEvent.contextMenu(await screen.findByText('OTRO'));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Descartar registro/ }));
    expect(await screen.findByText(/eliminar 1 registro\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    await waitFor(() => expect(repo.deleteMany).toHaveBeenCalledWith(1, '202401', [2]));
  });

  it('al agregar un comprobante lo selecciona y avisa con su número y total', async () => {
    const existing = [aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002', customerName: 'OTRO' })];
    const created = aSalesInvoice({ id: 3, voucherNumber: '00000003', customerName: 'NUEVO', totalAmount: 1180 });
    renderPage(existing);
    await screen.findByText('OTRO');

    repo.create.mockResolvedValue(created);
    repo.findPage.mockResolvedValue([...existing, created]);
    repo.summarize.mockResolvedValue({ count: 3, totals: {} });
    repo.findIds.mockResolvedValue([1, 2, 3]);
    fireEvent.click(screen.getByRole('button', { name: 'Agregar Venta' }));
    fireEvent.click(await screen.findByText('Enviar formulario'));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Factura F001-00000003 agregada',
        expect.objectContaining({ description: 'Total S/ 1,180.00 · Enero 2024' })
      )
    );
    expect(await screen.findByText('Fila 3 de 3 · Enero 2024')).toBeInTheDocument();
    expect(screen.getByText('F001-00000003', { selector: 'aside *' })).toBeInTheDocument();
    expect(screen.getByText('NUEVO', { selector: 'td' }).closest('tr')).toHaveAttribute('aria-current', 'true');
  });

  it('el aviso de exportación dice qué archivo y cuántos registros se exportaron', async () => {
    const user = userEvent.setup();
    handleExport.mockResolvedValue('/Users/conta/LE2099_ventas.csv');
    renderPage([aSalesInvoice(), aSalesInvoice({ id: 2, voucherNumber: '00000002' })]);
    await screen.findAllByText('CLIENTE EJEMPLO');
    await user.click(screen.getByRole('button', { name: 'Exportar' }));
    await user.click(await screen.findByRole('menuitem', { name: 'CSV' }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'CSV exportado',
        expect.objectContaining({
          description: 'LE2099_ventas.csv · 2 registros de ventas',
          action: expect.objectContaining({ label: 'Mostrar en carpeta' })
        })
      )
    );
  });

  it('en una ventana chica la barra deja solo íconos y la búsqueda se despliega al pedirla', async () => {
    observedWidth = 1000;
    renderPage([aSalesInvoice()]);
    await screen.findByText('CLIENTE EJEMPLO');
    expect(screen.getByRole('button', { name: 'Importar' })).toHaveAttribute('title', 'Importar');
    expect(within(screen.getByRole('button', { name: 'Importar' })).queryByText('Importar')).toBeNull();
    expect(within(screen.getByRole('button', { name: 'Agregar Venta' })).queryByText('Agregar Venta')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Buscar en la tabla' }));
    const search = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
    expect(search).toHaveFocus();
    act(() => search.blur());
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('con espacio de sobra la barra muestra los textos y el campo de búsqueda', async () => {
    observedWidth = 1600;
    renderPage([aSalesInvoice()]);
    await screen.findByText('CLIENTE EJEMPLO');
    expect(within(screen.getByRole('button', { name: 'Importar' })).getByText('Importar')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar en la tabla' })).toBeInTheDocument();
  });
});
