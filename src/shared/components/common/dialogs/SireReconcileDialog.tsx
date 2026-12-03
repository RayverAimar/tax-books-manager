import { useState } from 'react';
import { open as openFile } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import { FileCheck2, Loader2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/shared/components/ui/dialog';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { formatCount } from '@/shared/components/shell/format';
import { formatCurrency } from '@/shared/lib/formatters/currency';
import { emitDataUpdated } from '@/shared/lib/events/data-events';
import { showSuccess, showWarning } from '@/shared/lib/utils/toast';
import { cn } from '@/shared/lib/utils';
import { readSireFile } from '@/shared/lib/sire/read-sire-file';
import { fileNameOf } from '@/shared/lib/utils/file-name';
import {
  applyReconciliation,
  counterpartyName,
  reconcile,
  sumTotal,
  voucherLabel,
  type LedgerInvoice,
  type ReconciledPair,
  type Reconciliation
} from '@/shared/lib/sire/reconcile';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType } from '@/shared/types/invoice.types';

interface SireReconcileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: InvoiceType;
  periodCode: string;
  onApplied?: () => void;
}

interface Review {
  fileName: string;
  sire: LedgerInvoice[];
  local: LedgerInvoice[];
  result: Reconciliation;
}

const BOOK_NAMES: Record<InvoiceType, string> = { sales: 'Registro de Ventas', purchases: 'Registro de Compras' };

function leftOpen(pending: number): string {
  return pending === 1 ? 'Queda 1 diferencia' : `Quedan ${formatCount(pending)} diferencias`;
}

function totalsLine({ sire, local }: Review): string {
  return (
    `SIRE ${formatCount(sire.length)} comprobantes por ${formatCurrency(sumTotal(sire))} · ` +
    `tu libro ${formatCount(local.length)} por ${formatCurrency(sumTotal(local))}`
  );
}

const CHOICE_ROW = 'flex cursor-pointer items-start gap-2.5 px-3 py-2 text-sm transition-colors hover:bg-muted/60';

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'ok' | 'warn' }) {
  return (
    <div className="rounded-ctl border px-3 py-2">
      <p className="text-2xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          'text-lg font-semibold tabular-nums',
          tone === 'ok' && 'text-primary',
          tone === 'warn' && value > 0 && 'text-warn'
        )}
      >
        {formatCount(value)}
      </p>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ul className="divide-y divide-rule rounded-ctl border">{children}</ul>
    </section>
  );
}

function Row({
  type,
  invoice,
  detail,
  choice
}: {
  type: InvoiceType;
  invoice: LedgerInvoice;
  detail: React.ReactNode;
  choice?: { label: string; checked: boolean; onChange: (checked: boolean) => void };
}) {
  const body = (
    <>
      {choice && (
        <Checkbox
          checked={choice.checked}
          onCheckedChange={(v) => choice.onChange(v === true)}
          aria-label={`${choice.label}: ${voucherLabel(type, invoice)}`}
          className="mt-0.5"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="font-medium tabular-nums">{voucherLabel(type, invoice)}</span>
          <span className="truncate text-muted-foreground">{counterpartyName(type, invoice)}</span>
        </span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
      {choice && <span className="shrink-0 text-xs text-muted-foreground">{choice.label}</span>}
    </>
  );
  return (
    <li>
      {choice ? (
        <label className={CHOICE_ROW}>{body}</label>
      ) : (
        <div className="flex items-start gap-2.5 px-3 py-2 text-sm">{body}</div>
      )}
    </li>
  );
}

/** Compares a declared month with the file SIRE registered; the book only changes where the user chooses. */
export function SireReconcileDialog({ open, onOpenChange, type, periodCode, onApplied }: SireReconcileDialogProps) {
  const { company } = useCompany();
  const { setSireCheck } = usePeriod();
  const [review, setReview] = useState<Review | null>(null);
  const [useSire, setUseSire] = useState<Set<ReconciledPair>>(new Set());
  const [addFromSire, setAddFromSire] = useState<Set<LedgerInvoice>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const periodLabel = PeriodUtils.formatPeriodLabel(periodCode);
  const repo = type === 'sales' ? RepositoryFactory.getSalesRepository() : RepositoryFactory.getPurchasesRepository();

  const reset = () => {
    setReview(null);
    setUseSire(new Set());
    setAddFromSire(new Set());
    setError(null);
    setBusy(false);
  };

  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const toggle = <T,>(set: Set<T>, item: T, checked: boolean): Set<T> => {
    const next = new Set(set);
    if (checked) next.add(item);
    else next.delete(item);
    return next;
  };

  const pickFile = async () => {
    if (!company) return;
    setError(null);
    const path = await openFile({
      multiple: false,
      filters: [{ name: 'Archivo de SIRE', extensions: ['zip', 'txt', 'csv'] }]
    });
    if (!path) return;
    setBusy(true);
    try {
      const fileName = fileNameOf(path as string);
      const parsed = await readSireFile(type, fileName, await readFile(path as string));
      if (parsed.data.length === 0) {
        setError(parsed.errors[0] ?? 'El archivo no tiene comprobantes.');
        return;
      }
      // A partly read file would list the missing vouchers as differences and save a wrong check.
      if (!parsed.success || parsed.errors.length > 0) {
        setError(`El archivo de SIRE no se pudo leer completo. ${parsed.errors[0] ?? ''}`.trim());
        return;
      }
      const otherRuc = parsed.data.find((invoice) => invoice.ruc && invoice.ruc !== company.ruc)?.ruc;
      if (otherRuc) {
        setError(`El archivo es del RUC ${otherRuc} y tu empresa es ${company.ruc}. Elige el archivo de tu empresa.`);
        return;
      }
      const otherPeriod = parsed.data.find((invoice) => invoice.period && invoice.period !== periodCode)?.period;
      if (otherPeriod) {
        setError(
          `El archivo es de ${PeriodUtils.formatPeriodLabel(otherPeriod)}, no de ${periodLabel}. ` +
            'Descarga de SIRE el periodo correcto.'
        );
        return;
      }
      const local = (await repo.getAll(company.id, periodCode)) as LedgerInvoice[];
      setReview({ fileName, sire: parsed.data, local, result: reconcile(type, local, parsed.data) });
    } catch (e) {
      setError(`No se pudo leer el archivo. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!company || !review) return;
    setBusy(true);
    try {
      const { records, pending } = applyReconciliation(review.result, review.local, { useSire, addFromSire });
      await repo.replacePeriodRecords(company.id, periodCode, records as SalesInvoice[] & PurchaseInvoice[]);
      const check = await RepositoryFactory.getPeriodRepository().saveSireCheck(company.id, periodCode, type, {
        fileName: review.fileName,
        recordCount: review.sire.length,
        totalAmount: sumTotal(review.sire),
        pending
      });
      setSireCheck(type, check);
      emitDataUpdated(type, periodCode, records.length);
      onApplied?.();
      if (pending === 0) {
        showSuccess('Conciliado con SIRE', {
          description: `${periodLabel} coincide con lo que SUNAT registró.`
        });
      } else {
        showWarning('Conciliación guardada', {
          description: `${leftOpen(pending)} con SIRE por revisar en ${periodLabel}.`
        });
      }
      close(false);
    } catch (e) {
      setError(`No se pudo guardar la conciliación. ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  };

  const result = review?.result;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Conciliar con SIRE · {periodLabel}</DialogTitle>
          <DialogDescription>
            Sube lo que descargaste de SIRE después de presentar tu {BOOK_NAMES[type]}. Comparamos cada comprobante con
            tu libro y nada cambia hasta que lo confirmes.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-5 min-h-0 flex-1 space-y-4 overflow-y-auto px-5">
          {!result ? (
            <div
              className="flex flex-col items-center gap-3 rounded-ctl border border-dashed border-input px-4 py-8
                text-center"
            >
              <FileCheck2 className="h-8 w-8 text-muted-foreground" />
              <p className="max-w-sm text-sm text-muted-foreground">
                Acepta el ZIP de SIRE o el TXT/CSV que viene dentro. Debe ser de tu empresa y de {periodLabel}.
              </p>
              <Button onClick={() => void pickFile()} disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                Elegir archivo de SIRE…
              </Button>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{review.fileName}</span> · {totalsLine(review)}
              </p>
              <div className="grid grid-cols-4 gap-2">
                <Stat label="Coinciden" value={result.matched.length} tone="ok" />
                <Stat label="Montos distintos" value={result.differing.length} tone="warn" />
                <Stat label="Solo en SIRE" value={result.onlySire.length} tone="warn" />
                <Stat label="Solo en tu libro" value={result.onlyLocal.length} tone="warn" />
              </div>
              {result.matched.length + result.differing.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Los {formatCount(result.matched.length + result.differing.length)} comprobantes que están en ambos
                  guardan el CAR que les asignó SUNAT.
                </p>
              )}

              {result.differing.length > 0 && (
                <Section
                  title="Montos distintos"
                  hint="Marca los que quieras dejar como los registró SUNAT; el resto se queda como está en tu libro."
                >
                  {result.differing.map((pair) => (
                    <Row
                      key={pair.local.id}
                      type={type}
                      invoice={pair.local}
                      detail={pair.diffs
                        .map(
                          (d) => `${d.label}: ${formatCurrency(d.local)} en tu libro, ${formatCurrency(d.sire)} en SIRE`
                        )
                        .join(' · ')}
                      choice={{
                        label: 'Usar SIRE',
                        checked: useSire.has(pair),
                        onChange: (checked) => setUseSire((s) => toggle(s, pair, checked))
                      }}
                    />
                  ))}
                </Section>
              )}

              {result.onlySire.length > 0 && (
                <Section
                  title="Solo en SIRE"
                  hint="SUNAT los tiene registrados y tu libro no. Marca los que quieras agregar."
                >
                  {result.onlySire.map((invoice, i) => (
                    <Row
                      key={`sire-${i}`}
                      type={type}
                      invoice={invoice}
                      detail={`Total CP ${formatCurrency(invoice.totalAmount ?? 0)}`}
                      choice={{
                        label: 'Agregar',
                        checked: addFromSire.has(invoice),
                        onChange: (checked) => setAddFromSire((s) => toggle(s, invoice, checked))
                      }}
                    />
                  ))}
                </Section>
              )}

              {result.onlyLocal.length > 0 && (
                <Section
                  title="Solo en tu libro"
                  hint="No figuran en lo que SUNAT registró. Revísalos en la tabla: si no corresponden, elimínalos."
                >
                  {result.onlyLocal.map((invoice) => (
                    <Row
                      key={invoice.id}
                      type={type}
                      invoice={invoice}
                      detail={`Total CP ${formatCurrency(invoice.totalAmount ?? 0)}`}
                    />
                  ))}
                </Section>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={busy}>
            Cancelar
          </Button>
          {result && (
            <Button onClick={() => void save()} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Guardar conciliación
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
