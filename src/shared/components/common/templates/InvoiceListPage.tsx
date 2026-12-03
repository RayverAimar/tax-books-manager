import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building,
  Calendar,
  ClipboardList,
  Copy,
  FileText,
  Loader2,
  PanelRight,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload
} from 'lucide-react';
import type { ColumnDef, RowSelectionState, VisibilityState } from '@tanstack/react-table';
import { DataTable, type RowMenuContext } from '@/shared/components/common/data-table/DataTable';
import { DataTableToolbar, type ColumnsMode } from '@/shared/components/common/data-table/DataTableToolbar';
import { TableSearchField } from '@/shared/components/common/data-table/TableSearchField';
import {
  ESSENTIAL_FIELDS,
  INVOICE_FIELDS,
  SUMMARY_FIELDS,
  fieldOf,
  toInputValue,
  voucherNameOf
} from '@/shared/components/common/data-table/invoice-fields';
import {
  createViewportStore,
  useViewportRange,
  type ViewportStore
} from '@/shared/components/common/data-table/viewport-store';
import { RecordInspector, voucherIdOf, type InspectorRecord } from '../inspector/RecordInspector';
import { ImportConfirmationDialog } from './ImportConfirmationDialog';
import { ConfirmDiscardDialog } from '../dialogs/ConfirmDiscardDialog';
import { DeclaredPeriodWarningDialog } from '../dialogs/DeclaredPeriodWarningDialog';
import { useForeignRucConfirm } from '../dialogs/ForeignRucAlert';
import { foreignRucs } from '@/shared/lib/import/foreign-ruc';
import { splitByExisting, type LedgerInvoice } from '@/shared/lib/sire/reconcile';
import { SireExportOptionsDialog, type SireExportOptionsResult } from '../dialogs/SireExportOptionsDialog';
import { DeclaredStrip, DeclaredToggle } from '../DeclaredToggle';
import { AddInvoiceButton } from '../AddInvoiceButton';
import { ImportButton } from '../import-export/ImportButton';
import { ExportButton } from '../import-export/ExportButton';
import { ExportPDFButton } from '../import-export/ExportPDFButton';
import { EmptyStateView } from './EmptyStateView';
import { ErrorBoundary } from '../ErrorBoundary';
import { useShortcut } from './use-shortcut';
import { useElementWidth } from './use-element-width';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut } from '@/shared/components/ui/dropdown-menu';
import { SlidePanel } from '@/shared/components/shell/SlidePanel';
import { Toolbar, ToolbarSpacer, StatusBar, StatusValue } from '@/shared/components/shell/Toolbar';
import { PeriodStepper } from '@/shared/components/shell/PeriodStepper';
import { useShell } from '@/shared/components/shell/ShellContext';
import { formatCount, formatSoles, formatShortcut, isMac } from '@/shared/components/shell/format';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import type { PeriodSummaryData } from '@/shared/lib/export/pdf-export';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { usePagedInvoices } from '@/shared/hooks/usePagedInvoices';
import { useImport } from '@/shared/hooks/useImport';
import { useExport } from '@/shared/hooks/useExport';
import {
  showError,
  showSuccess,
  showWarning,
  showInfo,
  showExportSuccess,
  showExportCancelled,
  showExportError,
  exportedRecordsDescription
} from '@/shared/lib/utils/toast';
import { useSalesColumns } from '@/features/sales/components/SalesColumns';
import { usePurchasesColumns } from '@/features/purchases/components/PurchasesColumns';
import { calculateSalesRelatedFields, calculatePurchaseRelatedFields } from '@/shared/lib/utils/invoice-calculations';
import { checkCellEdit, cellIssuesOf } from '@/shared/lib/validators/cell-edit.validator';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { emitDataImported } from '@/shared/lib/events/data-events';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType, InvoiceMap, CreateInvoiceData, ExportFormat } from '@/shared/types/invoice.types';

// Keeps the cell editor open with the typed value; the toast already explained the rejection.
class CellEditRejectedError extends Error {}

const NO_PERIOD_HINT =
  'Usa el selector de periodo en la parte superior, o elige un mes en la barra lateral, ' +
  'para ver y gestionar tus registros.';
const emptyHint = (type: InvoiceType, periodLabel: string) =>
  `${periodLabel} no tiene comprobantes de ${type === 'sales' ? 'venta' : 'compra'}. ` +
  'Importa el archivo de SIRE o agrega el primero.';

const EXPORT_TITLES: Record<ExportFormat, string> = {
  zip: 'ZIP para SUNAT exportado',
  txt: 'TXT de SIRE exportado',
  xlsx: 'Excel exportado',
  csv: 'CSV exportado'
};

const COMPACT_TOOLBAR_WIDTH = 1500;
const ICON_ADD_WIDTH = 1100;
const NARROW_WIDTH = 900;
const INSPECTOR_MIN_WINDOW = 1300;

const FEMININE_VOUCHER = /^(Factura|Boleta|Nota|Liquidación|Carta|Guía|Póliza|Declaración|Constancia|Cuenta|Hoja)/;

function addedTitleOf(type: InvoiceType, record: Record<string, unknown>) {
  const name = voucherNameOf(record.voucherType);
  const label = name === 'Otros' ? 'Comprobante' : name;
  return `${label} ${voucherIdOf(type, record)} ${FEMININE_VOUCHER.test(label) ? 'agregada' : 'agregado'}`;
}

async function copyToClipboard(text: string, title: string, description?: string) {
  try {
    await navigator.clipboard.writeText(text);
    showSuccess(title, { description });
  } catch {
    showError('No se pudo copiar', { description: 'El portapapeles no está disponible.' });
  }
}

interface InvoiceListPageConfig<T extends InvoiceType, FormData = InvoiceMap<T>> {
  type: T;
  title: string;
  addButtonLabel: string;
  dialogTitle: string;
  dialogDescription: string;
  columns?: ColumnDef<InvoiceMap<T>>[];
  FormComponent: React.ComponentType<{
    onSubmit: (data: FormData) => void;
    onCancel?: () => void;
    defaultValues?: Partial<FormData>;
  }>;
  transformFormData?: (data: FormData) => CreateInvoiceData<T>;
}

interface ActiveRow {
  row: InspectorRecord;
  index: number;
  queryKey: string;
}

function VisibleRange({ store, count }: { store: ViewportStore; count: number }) {
  const { first, last } = useViewportRange(store);
  if (count === 0 || last < first) return null;
  return (
    <span>
      Filas {formatCount(first + 1)}–{formatCount(last + 1)} de {formatCount(count)}
    </span>
  );
}

export function InvoiceListPage<T extends InvoiceType, FormData = InvoiceMap<T>>({
  type,
  title,
  addButtonLabel,
  dialogTitle,
  dialogDescription,
  columns: providedColumns,
  FormComponent,
  transformFormData
}: InvoiceListPageConfig<T, FormData>) {
  const navigate = useNavigate();
  const { company } = useCompany();
  const { selectedPeriod, period, toggleDeclared } = usePeriod();
  const { periods, reloadPeriods, goToPeriod } = useShell();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);
  const [declaredWarning, setDeclaredWarning] = useState<{
    isOpen: boolean;
    operationType: 'import' | 'edit' | 'delete' | null;
    onConfirm: (() => void) | null;
  }>({
    isOpen: false,
    operationType: null,
    onConfirm: null
  });
  const [sireOptionsOpen, setSireOptionsOpen] = useState(false);
  const [sireFormat, setSireFormat] = useState<'zip' | 'txt'>('zip');
  const [importConfirmation, setImportConfirmation] = useState<{
    isOpen: boolean;
    existingCount: number;
    newData: InvoiceMap<T>[] | null;
    format: 'csv' | 'txt' | null;
  }>({
    isOpen: false,
    existingCount: 0,
    newData: null,
    format: null
  });
  const [columnsMode, setColumnsMode] = useState<ColumnsMode>('all');
  const [inspectorOpen, setInspectorOpen] = useState(() => window.innerWidth >= INSPECTOR_MIN_WINDOW);
  const [active, setActive] = useState<ActiveRow | null>(null);
  const [pendingReveal, setPendingReveal] = useState<{ record: InspectorRecord; index: number } | null>(null);
  const [revealRow, setRevealRow] = useState<{ id: number; index: number } | null>(null);
  const [revealKeyColumns, setRevealKeyColumns] = useState(0);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [widthRef, mainWidth] = useElementWidth<HTMLDivElement>();
  const [selectedCache, setSelectedCache] = useState<ReadonlyMap<number, InspectorRecord>>(new Map());
  const [viewport] = useState(createViewportStore);
  const searchRef = useRef<HTMLInputElement>(null);

  const salesRepo = useMemo(() => RepositoryFactory.getSalesRepository(), []);
  const purchasesRepo = useMemo(() => RepositoryFactory.getPurchasesRepository(), []);

  const paged = usePagedInvoices(type, company?.id ?? null, selectedPeriod);
  const { reload, patchRow, findLoaded, loadAll, findAllIds, setSearch, setSorting } = paged;
  const isLoadingData = paged.isLoading;
  const selectedIds = useMemo(() => Object.keys(rowSelection).map(Number), [rowSelection]);
  const isDeclared = Boolean(type === 'sales' ? period?.salesDeclared : period?.purchasesDeclared);
  const periodLabel = selectedPeriod ? PeriodUtils.formatPeriodLabel(selectedPeriod) : '';
  const ownerName = company?.businessName;
  const cellIssues = useMemo(() => {
    const issues = new Map<number, Map<string, string>>();
    if (!selectedPeriod) return issues;
    for (const row of paged.rows) {
      const rowIssues = cellIssuesOf(type, row as SalesInvoice | PurchaseInvoice, selectedPeriod, ownerName);
      if (rowIssues.size > 0) issues.set(row.id, rowIssues);
    }
    return issues;
  }, [paged.rows, type, selectedPeriod, ownerName]);
  const { handleImport, isImporting } = useImport(type);
  const { confirmForeignRuc, alert: foreignRucAlert } = useForeignRucConfirm();
  const { handleExport, isExporting } = useExport(type, selectedPeriod || undefined);

  const companyRef = useRef(company);
  const selectedPeriodRef = useRef(selectedPeriod);
  const periodRef = useRef(period);
  const queryKeyRef = useRef(paged.queryKey);

  useEffect(() => {
    companyRef.current = company;
    selectedPeriodRef.current = selectedPeriod;
    periodRef.current = period;
    queryKeyRef.current = paged.queryKey;
  }, [company, selectedPeriod, period, paged.queryKey]);

  useEffect(() => {
    setRowSelection({});
    setActive(null);
  }, [company?.id, selectedPeriod]);

  useEffect(() => {
    setActive((current) => {
      if (!current) return current;
      const fresh = paged.rows.find((row) => row.id === current.row.id) as InspectorRecord | undefined;
      return fresh && fresh !== current.row ? { ...current, row: fresh } : current;
    });
  }, [paged.rows]);

  // Remembers selected rows as they pass through the loaded window, to total them later.
  useEffect(() => {
    setSelectedCache((previous) => {
      const loaded = new Map(paged.rows.map((row) => [row.id, row as unknown as InspectorRecord]));
      const next = new Map<number, InspectorRecord>();
      for (const id of selectedIds) {
        const row = loaded.get(id) ?? previous.get(id);
        if (row) next.set(id, row);
      }
      return next;
    });
  }, [selectedIds, paged.rows]);

  const declaredWarningResolveRef = useRef<((value: boolean) => void) | null>(null);

  const salesColumns = useSalesColumns();
  const purchasesColumns = usePurchasesColumns();
  const tableColumns = useMemo(() => {
    if (providedColumns) return providedColumns;
    return (type === 'sales' ? salesColumns : purchasesColumns) as ColumnDef<InvoiceMap<T>>[];
  }, [providedColumns, type, salesColumns, purchasesColumns]);

  const columnVisibility = useMemo<VisibilityState>(() => {
    if (columnsMode === 'all') return {};
    const essential = ESSENTIAL_FIELDS[type];
    return Object.fromEntries(tableColumns.map((column) => [column.id ?? '', essential.has(column.id ?? '')] as const));
  }, [columnsMode, type, tableColumns]);

  const autoSaveRecords = useCallback(
    async (records: InvoiceMap<T>[]) => {
      if (!company || !selectedPeriod) {
        return false;
      }

      try {
        if (type === 'sales') {
          await salesRepo.replacePeriodRecords(company.id, selectedPeriod, records as SalesInvoice[]);
        } else {
          await purchasesRepo.replacePeriodRecords(company.id, selectedPeriod, records as PurchaseInvoice[]);
        }
        return true;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        showError('Error al guardar', {
          description: `No se pudieron guardar los cambios en la base de datos. ${errorMsg}`
        });
        return false;
      }
    },
    [company, selectedPeriod, type, salesRepo, purchasesRepo]
  );

  const autoSaveRecordsRef = useRef(autoSaveRecords);
  useEffect(() => {
    autoSaveRecordsRef.current = autoSaveRecords;
  }, [autoSaveRecords]);

  const afterDataChange = useCallback(() => {
    reload();
    void reloadPeriods();
  }, [reload, reloadPeriods]);

  /** On a "periodo declarado", confirms first and unmarks it; returns false if cancelled. */
  const checkDeclaredAndExecute = useCallback(
    async (operationType: 'import' | 'edit' | 'delete', operation: () => void | Promise<void>): Promise<boolean> => {
      if (!company || !selectedPeriod) {
        await operation();
        return true;
      }

      const declared = type === 'sales' ? period?.salesDeclared || false : period?.purchasesDeclared || false;

      if (!declared) {
        await operation();
        return true;
      }

      return new Promise((resolve) => {
        declaredWarningResolveRef.current = resolve;
        setDeclaredWarning({
          isOpen: true,
          operationType,
          onConfirm: async () => {
            try {
              await toggleDeclared(company.id, type);
            } catch {
              showError('Error', { description: 'No se pudo actualizar el estado del período.' });
              declaredWarningResolveRef.current = null;
              resolve(false);
              return;
            }

            await operation();
            declaredWarningResolveRef.current = null;
            resolve(true);
          }
        });
      });
    },
    [company, selectedPeriod, type, period, toggleDeclared]
  );

  const handleImportClick = useCallback(
    async (format: 'csv' | 'txt') => {
      const result = await handleImport(format);

      const companyRuc = companyRef.current?.ruc;
      if (
        result?.success &&
        companyRuc &&
        !(await confirmForeignRuc(foreignRucs(result.data, companyRuc), companyRuc))
      ) {
        return;
      }

      if (result?.success) {
        await checkDeclaredAndExecute('import', async () => {
          // Counted from the database: the cached count is 0 while the period loads or after a failed load,
          // and trusting it would replace the period without asking.
          const repo = type === 'sales' ? salesRepo : purchasesRepo;
          const existingCount = (await repo.summarize(companyRef.current!.id, selectedPeriodRef.current!, '')).count;
          if (existingCount > 0) {
            setImportConfirmation({
              isOpen: true,
              existingCount,
              newData: result.data,
              format: format
            });
          } else {
            const saveSuccess = await autoSaveRecordsRef.current(result.data);

            if (saveSuccess) {
              afterDataChange();
              emitDataImported(type, selectedPeriodRef.current!, result.data.length, 'single-file');
              showSuccess('Importación exitosa', {
                description: `Se importaron y guardaron ${result.data.length} registros correctamente.`
              });
            }

            if (result.warnings.length > 0) {
              showWarning('Advertencias', {
                description: `${result.warnings.length} advertencias durante la importación`
              });
            }
          }
        });
      } else if (result) {
        // Known causes get a friendlier text; anything else shows the importer's own reason.
        let errorMessage = result.errors[0] ?? 'Error al procesar el archivo';

        if (result.errors.some((e) => e.includes('Columnas faltantes'))) {
          errorMessage =
            'El archivo no tiene todas las columnas requeridas. ' +
            'Verifica que sea un archivo de formato SUNAT válido.';
        } else if (result.errors.some((e) => e.includes('Columnas extra'))) {
          errorMessage = 'El archivo contiene columnas no reconocidas. Verifica el formato del archivo.';
        } else if (result.errors.some((e) => e.includes('está vacío'))) {
          errorMessage = 'El archivo está vacío o no contiene datos.';
        } else if (result.errors.some((e) => e.includes('no parece ser un formato válido'))) {
          errorMessage =
            format === 'csv'
              ? 'El archivo no es un CSV válido. Debe usar comas (,) como separador.'
              : 'El archivo no es un TXT válido. Debe usar pipe (|) como separador.';
        } else if (result.errors.some((e) => e.includes('No se pudieron leer las columnas'))) {
          errorMessage = 'No se pudieron identificar las columnas del archivo. Verifica que tenga encabezados.';
        }

        showError('Error al importar', {
          description: errorMessage
        });
      }
    },
    [handleImport, type, afterDataChange, checkDeclaredAndExecute, confirmForeignRuc, salesRepo, purchasesRepo]
  );

  const handleImportConfirmation = useCallback(
    async (action: 'replace' | 'append' | 'cancel') => {
      if (!importConfirmation.newData) return;

      if (action === 'cancel') {
        showInfo('Importación cancelada', {
          description: 'No se realizaron cambios.'
        });

        setImportConfirmation({
          isOpen: false,
          existingCount: 0,
          newData: null,
          format: null
        });
        return;
      }

      const newData = importConfirmation.newData;
      let saveSuccess: boolean;
      let saved = newData.length;
      let repeated = 0;

      if (action === 'replace') {
        saveSuccess = await autoSaveRecordsRef.current(newData);
      } else {
        try {
          const repo = type === 'sales' ? salesRepo : purchasesRepo;
          const existing = (await repo.getAll(companyRef.current!.id, selectedPeriodRef.current!)) as LedgerInvoice[];
          // Vouchers already in the book are skipped, so importing the same file twice never duplicates it.
          const split = splitByExisting(type, existing, newData as LedgerInvoice[]);
          await repo.appendRecords(
            companyRef.current!.id,
            selectedPeriodRef.current!,
            split.fresh as SalesInvoice[] & PurchaseInvoice[]
          );
          saved = split.fresh.length;
          repeated = split.repeated.length;
          saveSuccess = true;
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          showError('Error al guardar', {
            description: `No se pudieron guardar los cambios en la base de datos. ${reason}`
          });
          saveSuccess = false;
        }
      }

      if (saveSuccess) {
        afterDataChange();
        emitDataImported(type, selectedPeriodRef.current!, saved, 'single-file');

        const actionText = action === 'replace' ? 'reemplazaron' : 'agregaron';
        const skipped = repeated > 0 ? ` ${repeated} ya estaban en el libro y no se duplicaron.` : '';
        showSuccess(saved === 0 ? 'Nada nuevo que agregar' : 'Importación exitosa', {
          description:
            saved === 0
              ? `Los ${repeated} comprobantes del archivo ya estaban en el libro; no se duplicó ninguno.`
              : `Se ${actionText} y guardaron ${saved} registros correctamente.${skipped}`
        });
      }

      setImportConfirmation({
        isOpen: false,
        existingCount: 0,
        newData: null,
        format: null
      });
    },
    [importConfirmation.newData, type, salesRepo, purchasesRepo, afterDataChange]
  );

  const runExport = useCallback(
    async (format: ExportFormat, sireOptions?: SireExportOptionsResult) => {
      try {
        const records = (await loadAll()) as SalesInvoice[] | PurchaseInvoice[];
        const filePath = await handleExport(records, format, sireOptions);

        if (filePath) {
          showExportSuccess(
            EXPORT_TITLES[format],
            filePath,
            exportedRecordsDescription(filePath, records.length, type)
          );
        } else {
          showExportCancelled();
        }
      } catch (error) {
        showExportError(error);
      }
    },
    [handleExport, type, loadAll]
  );

  const handleExportClick = useCallback(
    async (format: ExportFormat) => {
      // ZIP and TXT are the official SIRE file, so the "oportunidad" is asked first.
      if (format === 'zip' || format === 'txt') {
        setSireFormat(format);
        setSireOptionsOpen(true);
        return;
      }
      await runExport(format);
    },
    [runExport]
  );

  const handleSireOptionsConfirm = useCallback(
    (result: SireExportOptionsResult) => {
      void runExport(sireFormat, result);
    },
    [runExport, sireFormat]
  );

  const handleFormSubmit = useCallback(
    async (data: FormData) => {
      const currentCompany = companyRef.current;
      const currentPeriod = selectedPeriodRef.current;

      if (!currentCompany || !currentPeriod) {
        showError('Error', {
          description: 'No se puede agregar el registro sin una empresa o período seleccionado'
        });
        return;
      }

      await checkDeclaredAndExecute('edit', async () => {
        const invoiceData: CreateInvoiceData<T> = transformFormData
          ? transformFormData(data)
          : (data as CreateInvoiceData<T>);

        let created: InspectorRecord;
        try {
          created = (await (type === 'sales'
            ? salesRepo.create(
                currentCompany.id,
                currentPeriod,
                invoiceData as unknown as Parameters<typeof salesRepo.create>[2]
              )
            : purchasesRepo.create(
                currentCompany.id,
                currentPeriod,
                invoiceData as unknown as Parameters<typeof purchasesRepo.create>[2]
              ))) as unknown as InspectorRecord;
          afterDataChange();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          showError('Error al guardar', {
            description: `Ocurrió un error al guardar el registro en la base de datos. ${errorMsg}`
          });
          return;
        }

        showSuccess(addedTitleOf(type, created), {
          description: `Total ${formatSoles(Number(created.totalAmount) || 0)} · ${PeriodUtils.formatPeriodLabel(
            currentPeriod
          )}`
        });

        // The new record has the highest id, so with no search or sort its position follows from it.
        setSearch('');
        setSorting([]);
        try {
          const repo = type === 'sales' ? salesRepo : purchasesRepo;
          const ids = await repo.findIds(currentCompany.id, currentPeriod, '');
          setPendingReveal({ record: created, index: Math.max(0, ids.indexOf(created.id)) });
        } catch {
          // Without the position the table cannot scroll to the row; the record is already saved.
        }
      });
    },
    [transformFormData, checkDeclaredAndExecute, type, salesRepo, purchasesRepo, afterDataChange, setSearch, setSorting]
  );

  useEffect(() => {
    if (!pendingReveal || paged.search || paged.sorting.length > 0 || paged.rowCount <= pendingReveal.index) return;
    setActive({ row: pendingReveal.record, index: pendingReveal.index, queryKey: paged.queryKey });
    setRevealRow({ id: pendingReveal.record.id, index: pendingReveal.index });
    setInspectorOpen(true);
    setPendingReveal(null);
  }, [pendingReveal, paged.search, paged.sorting, paged.rowCount, paged.queryKey]);

  const handleSelectAll = useCallback(async () => {
    const ids = await findAllIds();
    setRowSelection(Object.fromEntries(ids.map((id) => [String(id), true])));
  }, [findAllIds]);

  const handleDiscardClick = useCallback(() => {
    if (selectedIds.length === 0) return;
    setIsDiscardDialogOpen(true);
  }, [selectedIds.length]);

  const handleDiscardConfirmed = useCallback(async () => {
    if (selectedIds.length === 0) return;
    const rowCount = selectedIds.length;
    setIsDiscardDialogOpen(false);

    await checkDeclaredAndExecute('delete', async () => {
      const currentCompany = companyRef.current;
      const currentPeriod = selectedPeriodRef.current;
      if (!currentCompany || !currentPeriod) return;

      try {
        const repo = type === 'sales' ? salesRepo : purchasesRepo;
        await repo.deleteMany(currentCompany.id, currentPeriod, selectedIds);
        setRowSelection({});
        setActive((current) => (current && selectedIds.includes(current.row.id) ? null : current));
        afterDataChange();
        showSuccess('Registros eliminados', {
          description: `Se eliminaron ${rowCount} registro${rowCount === 1 ? '' : 's'} correctamente.`
        });
      } catch (error) {
        showError('Error al eliminar', {
          description: error instanceof Error ? error.message : String(error)
        });
      }
    });
  }, [selectedIds, checkDeclaredAndExecute, type, salesRepo, purchasesRepo, afterDataChange]);

  /**
   * Recalculates dependent fields, validates against SUNAT and writes everything in one UPDATE.
   * A rejection shows the reason and throws CellEditRejectedError.
   */
  const handleRecordEdit = useCallback(
    async (rowId: number, changes: Record<string, unknown>): Promise<boolean> => {
      const currentCompany = companyRef.current;
      const currentPeriod = selectedPeriodRef.current;
      if (!currentCompany || !currentPeriod) return false;

      return checkDeclaredAndExecute('edit', async () => {
        try {
          const repo = type === 'sales' ? salesRepo : purchasesRepo;
          const invoice = findLoaded(rowId) ?? (await repo.getById(rowId, currentCompany.id));
          if (!invoice) return;

          let proposed = invoice as SalesInvoice | PurchaseInvoice;
          let fieldsToUpdate: Record<string, unknown> = {};
          for (const [columnId, newValue] of Object.entries(changes)) {
            const related =
              type === 'sales'
                ? calculateSalesRelatedFields(proposed as SalesInvoice, columnId, newValue)
                : calculatePurchaseRelatedFields(proposed as PurchaseInvoice, columnId, newValue);
            fieldsToUpdate = { ...fieldsToUpdate, ...related };
            proposed = { ...proposed, ...related } as SalesInvoice | PurchaseInvoice;
          }

          const check = checkCellEdit(
            type,
            invoice as SalesInvoice | PurchaseInvoice,
            proposed,
            Object.keys(changes),
            currentPeriod,
            companyRef.current?.businessName
          );
          if (check.status === 'rejected') {
            showError(check.title, { description: check.description });
            throw new CellEditRejectedError();
          }

          const fieldsMap = fieldsToUpdate as Record<string, string | number | null>;
          if (type === 'sales') {
            await salesRepo.updateFields(currentCompany.id, currentPeriod, rowId, fieldsMap);
          } else {
            await purchasesRepo.updateFields(currentCompany.id, currentPeriod, rowId, fieldsMap);
          }

          // The row on screen already matches the database, so the window is not reloaded.
          patchRow(rowId, fieldsToUpdate as Partial<InvoiceMap<T>>);
          reload();

          if (check.status === 'inconsistent') {
            showWarning(check.title, { description: check.description });
            return;
          }

          const updated = Object.keys(fieldsToUpdate).length;
          showSuccess(updated > 1 ? 'Campos actualizados' : 'Celda actualizada', {
            description:
              updated > 1 ? `Se actualizaron ${updated} campos correctamente.` : 'El cambio se guardó correctamente.'
          });
        } catch (error) {
          if (!(error instanceof CellEditRejectedError)) {
            showError('Error al guardar', {
              description: 'No se pudo guardar el cambio.'
            });
          }
          throw error;
        }
      });
    },
    [type, salesRepo, purchasesRepo, checkDeclaredAndExecute, findLoaded, patchRow, reload]
  );

  const handleCellEdit = useCallback(
    async (rowId: number, columnId: string, newValue: unknown) => {
      await handleRecordEdit(rowId, { [columnId]: newValue });
    },
    [handleRecordEdit]
  );

  const handleRowActivate = useCallback((row: InvoiceMap<T>, index: number) => {
    setActive({ row: row as unknown as InspectorRecord, index, queryKey: queryKeyRef.current });
  }, []);

  const toggleInspector = useCallback(() => setInspectorOpen((open) => !open), []);

  const handleRowOpen = useCallback(
    (row: InvoiceMap<T>, index: number) => {
      handleRowActivate(row, index);
      setInspectorOpen(true);
    },
    [handleRowActivate]
  );

  const discardRow = useCallback((id: number, withSelection: boolean) => {
    if (!withSelection) setRowSelection({ [String(id)]: true });
    setIsDiscardDialogOpen(true);
  }, []);

  const renderRowMenu = useCallback(
    ({ row, index, columnId, editCell }: RowMenuContext<InvoiceMap<T>>) => {
      const record = row as unknown as InspectorRecord;
      const field = columnId ? fieldOf(type, columnId) : undefined;
      const isSelected = Boolean(rowSelection[String(record.id)]);
      const withSelection = isSelected && selectedIds.length > 1;
      const rowText = INVOICE_FIELDS[type].map((f) => toInputValue(f, record[f.field])).join('\t');
      return (
        <>
          <DropdownMenuItem onSelect={() => handleRowOpen(row, index)}>
            <PanelRight />
            Ver detalle
            <DropdownMenuShortcut>{isMac ? '↵' : 'Enter'}</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!editCell} onSelect={() => editCell && window.setTimeout(editCell)}>
            <Pencil />
            Editar celda
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!field}
            onSelect={() =>
              field && void copyToClipboard(toInputValue(field, record[field.field]), 'Valor copiado', field.label)
            }
          >
            <Copy />
            Copiar valor
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              void copyToClipboard(rowText, 'Fila copiada', `${voucherIdOf(type, record)} · en orden SUNAT`)
            }
          >
            <ClipboardList />
            Copiar fila
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => discardRow(record.id, withSelection)}
            className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
          >
            <Trash2 />
            {withSelection ? `Descartar ${formatCount(selectedIds.length)} registros` : 'Descartar registro'}
            {isSelected && <DropdownMenuShortcut>{formatShortcut('⌫')}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        </>
      );
    },
    [type, rowSelection, selectedIds.length, handleRowOpen, discardRow]
  );

  const clearSearch = useCallback(() => setSearch(''), [setSearch]);

  const openSearch = useCallback(() => {
    setSearchExpanded(true);
    searchRef.current?.focus();
  }, []);

  useShortcut('KeyF', openSearch, { enabled: Boolean(selectedPeriod) });
  useShortcut('KeyI', toggleInspector);
  useShortcut('Backspace', handleDiscardClick, { enabled: selectedIds.length > 0, ignoreInInputs: true });

  const calculatePDFReportData = useCallback(
    (currentInvoices: InvoiceMap<T>[]): PeriodSummaryData | undefined => {
      const currentCompany = companyRef.current;
      const currentPeriod = selectedPeriodRef.current;
      const currentPeriodData = periodRef.current;

      if (!currentCompany || !currentPeriod || currentInvoices.length === 0) {
        return undefined;
      }

      const periodFormatted = currentPeriod.replace(/^(\d{4})(\d{2})$/, '$1/$2');
      const now = new Date();
      const day = String(now.getDate()).padStart(2, '0');
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const year = now.getFullYear();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const transactionDate = `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;

      const declared =
        type === 'sales' ? currentPeriodData?.salesDeclared || false : currentPeriodData?.purchasesDeclared || false;

      if (type === 'sales') {
        const salesTotals = currentInvoices.reduce(
          (acc, invoice) => {
            const salesInv = invoice as SalesInvoice;
            acc.taxableBase += salesInv.taxableBase || 0;
            acc.vatTotal += salesInv.vatAmount || 0;
            acc.totalAmount += salesInv.totalAmount || 0;
            return acc;
          },
          { taxableBase: 0, vatTotal: 0, totalAmount: 0 }
        );

        return {
          ruc: currentCompany.ruc,
          businessName: currentCompany.businessName,
          registryType: 'RVIE',
          period: periodFormatted,
          isDeclared: declared,
          recordCount: currentInvoices.length,
          transactionDate,
          totals: salesTotals
        };
      }

      const purchasesTotals = currentInvoices.reduce(
        (acc, invoice) => {
          const purchaseInv = invoice as PurchaseInvoice;
          acc.taxableBasePurchases += purchaseInv.taxableBaseTaxed || 0;
          acc.vatPurchases += purchaseInv.vatAmountTaxed || 0;
          acc.nonTaxableAmount += purchaseInv.nonTaxableValue || 0;
          acc.totalAmount += purchaseInv.totalAmount || 0;
          return acc;
        },
        { taxableBasePurchases: 0, vatPurchases: 0, nonTaxableAmount: 0, totalAmount: 0 }
      );

      return {
        ruc: currentCompany.ruc,
        businessName: currentCompany.businessName,
        registryType: 'RVCE',
        period: periodFormatted,
        isDeclared: declared,
        recordCount: currentInvoices.length,
        transactionDate,
        totals: purchasesTotals
      };
    },
    [type]
  );

  const summaryFields = SUMMARY_FIELDS[type];
  const selection = useMemo(() => {
    const count = selectedIds.length;
    const records = count > 0 && selectedCache.size === count ? selectedIds.map((id) => selectedCache.get(id)!) : null;
    let sums: Record<string, number> | null = null;
    if (records) {
      sums = Object.fromEntries(
        summaryFields.map(({ field }) => [field, records.reduce((sum, row) => sum + (Number(row[field]) || 0), 0)])
      );
    } else if (count > 0 && count === paged.rowCount) {
      sums = Object.fromEntries(summaryFields.map(({ field }) => [field, paged.totals[field] ?? 0]));
    }
    return { count, records, sums };
  }, [selectedIds, selectedCache, summaryFields, paged.rowCount, paged.totals]);

  const inspectorRecord = active?.row ?? (selection.count === 1 ? (selection.records?.[0] ?? null) : null);
  const inspectorPosition =
    active && active.queryKey === paged.queryKey ? { index: active.index, count: paged.rowCount } : null;
  const inspectorIssues = useMemo(
    () =>
      inspectorRecord && selectedPeriod
        ? cellIssuesOf(type, inspectorRecord as unknown as SalesInvoice | PurchaseInvoice, selectedPeriod, ownerName)
        : undefined,
    [inspectorRecord, selectedPeriod, type, ownerName]
  );

  if (!company) {
    return (
      <EmptyStateView
        icon={Building}
        title="No hay empresa registrada"
        description="Registra una empresa para comenzar a gestionar tus registros contables."
      >
        <Button onClick={() => navigate('/')}>Ir al resumen</Button>
      </EmptyStateView>
    );
  }

  const busy = isLoadingData || isImporting || isExporting;
  const isSearching = paged.search.length > 0;
  const isEmptyPeriod = !isLoadingData && paged.periodCount === 0 && !isSearching;
  const expectedCount = periods[type].find((p) => p.code === selectedPeriod)?.recordCount;
  const subtitle = !selectedPeriod
    ? 'Sin periodo seleccionado'
    : isLoadingData
      ? `${periodLabel} · cargando...`
      : isSearching
        ? `${periodLabel} · ${formatCount(paged.rowCount)} de ${formatCount(paged.periodCount)} registros`
        : `${periodLabel} · ${formatCount(paged.periodCount)} registros`;

  const compactToolbar = mainWidth !== null && mainWidth < COMPACT_TOOLBAR_WIDTH;
  const showSearchField = !compactToolbar || searchExpanded || isSearching;
  const addButton = (inToolbar: boolean) => (
    <AddInvoiceButton
      label={addButtonLabel}
      dialogTitle={dialogTitle}
      dialogDescription={dialogDescription}
      FormComponent={FormComponent}
      onSubmit={handleFormSubmit}
      disabled={busy}
      shortcut={inToolbar}
      compact={inToolbar && mainWidth !== null && mainWidth < ICON_ADD_WIDTH}
    />
  );

  const content = !selectedPeriod ? (
    <EmptyStateView icon={Calendar} title="Selecciona un periodo" description={NO_PERIOD_HINT} />
  ) : isLoadingData ? (
    <EmptyStateView
      icon={Loader2}
      spinning
      title="Cargando datos..."
      description={expectedCount ? `${periodLabel} · ${formatCount(expectedCount)} registros` : periodLabel}
    />
  ) : (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <DeclaredStrip type={type} onReconciled={afterDataChange} />
        {isEmptyPeriod ? (
          <EmptyStateView
            icon={FileText}
            title="No hay registros para mostrar"
            description={emptyHint(type, periodLabel)}
          >
            <Button variant="outline" onClick={() => void handleImportClick('csv')} disabled={busy}>
              <Upload />
              Importar CSV...
            </Button>
            <Button variant="outline" onClick={() => void handleImportClick('txt')} disabled={busy}>
              <Upload />
              Importar TXT...
            </Button>
            <div className="basis-full" />
            {addButton(false)}
          </EmptyStateView>
        ) : (
          <>
            <DataTableToolbar
              columnsMode={columnsMode}
              onColumnsModeChange={setColumnsMode}
              allColumnsCount={tableColumns.length}
              resultCount={paged.rowCount}
              isFiltered={isSearching}
              onClearFilter={clearSearch}
              selectedRows={selectedIds.length}
              onDiscardSelected={handleDiscardClick}
              onShowKeyColumns={() => setRevealKeyColumns((n) => n + 1)}
            />
            <div data-tour="table" className="min-h-0 flex-1">
              <ErrorBoundary
                fallback={
                  <EmptyStateView
                    icon={AlertCircle}
                    tone="destructive"
                    title="Error al cargar la tabla"
                    description="Hubo un problema al mostrar los datos. Intenta recargar la página."
                  >
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw />
                      Recargar
                    </Button>
                  </EmptyStateView>
                }
              >
                <DataTable
                  key={type}
                  columns={tableColumns}
                  rows={paged.rows}
                  rowsStart={paged.rowsStart}
                  rowCount={paged.rowCount}
                  onVisibleRangeChange={paged.requestRange}
                  queryKey={paged.queryKey}
                  sorting={paged.sorting}
                  onSortingChange={paged.setSorting}
                  rowSelection={rowSelection}
                  onRowSelectionChange={setRowSelection}
                  onSelectAll={handleSelectAll}
                  onCellEdit={handleCellEdit}
                  columnVisibility={columnVisibility}
                  totals={paged.totals}
                  cellIssues={cellIssues}
                  activeRowId={active?.row.id ?? null}
                  onRowActivate={handleRowActivate}
                  onRowOpen={handleRowOpen}
                  rowMenu={renderRowMenu}
                  revealRow={revealRow}
                  revealKeyColumns={revealKeyColumns}
                  viewport={viewport}
                />
              </ErrorBoundary>
            </div>
          </>
        )}
      </div>
      <SlidePanel open={inspectorOpen} width={304}>
        <RecordInspector
          type={type}
          bookLabel={title}
          periodLabel={periodLabel}
          record={inspectorRecord}
          position={inspectorPosition}
          issues={inspectorIssues}
          selection={selection}
          onSave={handleRecordEdit}
          onDiscardSelected={handleDiscardClick}
        />
      </SlidePanel>
    </div>
  );

  const totalField = summaryFields[summaryFields.length - 1].field;
  const showData = Boolean(selectedPeriod) && !isLoadingData;

  return (
    <>
      <div ref={widthRef} aria-hidden="true" className="h-0 shrink-0" />
      <Toolbar title={title} subtitle={subtitle}>
        <PeriodStepper value={selectedPeriod} onChange={(code) => void goToPeriod(code)} book={type} />
        {selectedPeriod && (
          <div data-tour="declared" className="flex">
            <DeclaredToggle type={type} disabled={busy} compact={mainWidth !== null && mainWidth < NARROW_WIDTH} />
          </div>
        )}
        {isLoadingData && selectedPeriod && !compactToolbar && (
          <span className="flex items-center gap-1 text-2xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Cargando...
          </span>
        )}
        <ToolbarSpacer />
        {selectedPeriod && (
          <>
            <div data-tour="import-export" className="flex items-center gap-1.5">
              <ImportButton
                onImport={handleImportClick}
                isImporting={isImporting}
                disabled={isLoadingData || isExporting}
                compact={compactToolbar}
              />
              <ExportButton
                onExport={handleExportClick}
                isExporting={isExporting}
                disabled={isLoadingData || isImporting || paged.periodCount === 0}
                compact={compactToolbar}
              />
              <ExportPDFButton
                loadInvoices={loadAll as () => Promise<SalesInvoice[] | PurchaseInvoice[]>}
                onCalculateData={
                  calculatePDFReportData as (
                    invoices: SalesInvoice[] | PurchaseInvoice[]
                  ) => PeriodSummaryData | undefined
                }
                disabled={isLoadingData || isImporting || paged.periodCount === 0}
                compact={compactToolbar}
              />
            </div>
            <div data-tour="add" className="flex">
              {addButton(true)}
            </div>
          </>
        )}
        {showSearchField ? (
          <TableSearchField
            ref={searchRef}
            value={paged.search}
            onChange={paged.setSearch}
            disabled={!selectedPeriod || isLoadingData || isEmptyPeriod}
            autoFocus={compactToolbar}
            onBlur={(text) => !text && setSearchExpanded(false)}
          />
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={openSearch}
            disabled={!selectedPeriod || isLoadingData || isEmptyPeriod}
            aria-label="Buscar en la tabla"
            title={`Buscar en la tabla (${formatShortcut('F')})`}
            className="shrink-0"
          >
            <Search />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleInspector}
          aria-pressed={inspectorOpen}
          aria-label="Mostrar inspector"
          data-tour="panels"
          title={`${inspectorOpen ? 'Ocultar' : 'Mostrar'} inspector (${formatShortcut('I')})`}
          className={cn('shrink-0', inspectorOpen && 'text-primary')}
        >
          <PanelRight />
        </Button>
      </Toolbar>

      {content}

      <StatusBar
        end={
          showData &&
          summaryFields.map(({ field, label }) => (
            <StatusValue key={field} label={label} value={formatSoles(paged.totals[field] ?? 0)} />
          ))
        }
      >
        {!selectedPeriod ? (
          <span>Sin periodo seleccionado</span>
        ) : isLoadingData ? (
          <span>Leyendo registros del periodo...</span>
        ) : (
          <>
            <b className="font-semibold text-foreground">
              {isSearching
                ? `${formatCount(paged.rowCount)} registros de ${formatCount(paged.periodCount)}`
                : `${formatCount(paged.periodCount)} registros`}
            </b>
            <VisibleRange store={viewport} count={paged.rowCount} />
            {selection.count > 0 && (
              <span>
                Selección: <b className="font-semibold text-foreground">{formatCount(selection.count)}</b>
                {selection.sums && (
                  <>
                    {' · Total CP '}
                    <b className="font-semibold text-foreground">{formatSoles(selection.sums[totalField] ?? 0)}</b>
                  </>
                )}
              </span>
            )}
          </>
        )}
      </StatusBar>

      <ImportConfirmationDialog
        isOpen={importConfirmation.isOpen}
        onClose={() => setImportConfirmation({ isOpen: false, existingCount: 0, newData: null, format: null })}
        onConfirm={handleImportConfirmation}
        existingCount={importConfirmation.existingCount}
        newCount={importConfirmation.newData?.length || 0}
        type={type}
      />

      <ConfirmDiscardDialog
        isOpen={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        selectedCount={selectedIds.length}
        onConfirm={handleDiscardConfirmed}
        onCancel={() => setIsDiscardDialogOpen(false)}
      />

      {foreignRucAlert}
      <DeclaredPeriodWarningDialog
        open={declaredWarning.isOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDeclaredWarning({ isOpen: false, operationType: null, onConfirm: null });
            // Settle the pending promise so the caller is not left waiting.
            if (declaredWarningResolveRef.current) {
              declaredWarningResolveRef.current(false);
              declaredWarningResolveRef.current = null;
            }
          }
        }}
        onConfirm={() => {
          if (declaredWarning.onConfirm) {
            declaredWarning.onConfirm();
            setDeclaredWarning({ isOpen: false, operationType: null, onConfirm: null });
          }
        }}
        periodCode={selectedPeriod || ''}
        operationType={declaredWarning.operationType || 'import'}
      />

      <SireExportOptionsDialog
        open={sireOptionsOpen}
        onOpenChange={setSireOptionsOpen}
        onConfirm={handleSireOptionsConfirm}
        type={type}
        periodCode={selectedPeriod ?? ''}
        declared={isDeclared}
        format={sireFormat}
        recordCount={paged.periodCount}
      />
    </>
  );
}
