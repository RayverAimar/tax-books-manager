import { memo, useMemo, useState, type ReactNode } from 'react';
import { PanelRight, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { showError } from '@/shared/lib/utils/toast';
import { formatAmount, formatCount, formatSoles, formatShortcut } from '@/shared/components/shell/format';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { parseCellInput } from '../data-table/cell-input';
import { useShortcut } from '../templates/use-shortcut';
import {
  FIELD_GROUPS,
  INVOICE_FIELDS,
  OTHER_FIELDS,
  SUMMARY_FIELDS,
  describeFieldValue,
  fieldOf,
  isEmptyValue,
  toInputValue,
  voucherNameOf,
  type InvoiceField
} from '../data-table/invoice-fields';

export type InspectorRecord = { id: number } & Record<string, unknown>;

export interface InspectorSelection {
  count: number;
  records: InspectorRecord[] | null;
  sums: Record<string, number> | null;
}

interface RecordInspectorProps {
  type: InvoiceType;
  bookLabel: string;
  periodLabel: string;
  record: InspectorRecord | null;
  position: { index: number; count: number } | null;
  issues?: ReadonlyMap<string, string>;
  selection: InspectorSelection;
  onSave: (rowId: number, changes: Record<string, unknown>) => Promise<boolean>;
  onDiscardSelected: () => void;
}

const NUMBER_FIELD: Record<InvoiceType, string> = { sales: 'voucherNumber', purchases: 'voucherNumberStart' };
const MAX_LISTED = 50;

export const voucherIdOf = (type: InvoiceType, record: Record<string, unknown>) =>
  [record.voucherSeries, record[NUMBER_FIELD[type]]].filter((part) => !isEmptyValue(part)).join('-') || 'Sin número';

const counterpartOf = (type: InvoiceType, record: Record<string, unknown>) =>
  String((type === 'sales' ? record.customerName : record.supplierName) ?? '');

export const RecordInspector = memo(function RecordInspector(props: RecordInspectorProps) {
  const { selection, record } = props;
  return (
    <aside className="flex w-full flex-col border-l bg-inspector" aria-label="Inspector del comprobante">
      {selection.count > 1 ? (
        <SelectionView {...props} />
      ) : record ? (
        <RecordView key={record.id} {...props} record={record} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <PanelRight className="mb-3 h-9 w-9 text-muted-foreground" strokeWidth={1.25} />
          <p className="text-base font-semibold">Sin selección</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Selecciona un comprobante para ver y editar todos sus campos aquí.
          </p>
        </div>
      )}
    </aside>
  );
});

function Header({ kicker, title, subtitle }: { kicker: string; title: string; subtitle: string }) {
  return (
    <div className="shrink-0 border-b px-4 pb-3 pt-3.5">
      <p className="text-2xs text-muted-foreground">{kicker}</p>
      <p className="mt-0.5 truncate text-base font-semibold">{title}</p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h3 className="flex justify-between pb-1.5 pt-3.5 text-2xs font-semibold text-faint">
        {title}
        {aside && <span className="font-normal">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

function SelectionView({ type, bookLabel, periodLabel, selection, onDiscardSelected }: RecordInspectorProps) {
  const listed = selection.records?.slice(0, MAX_LISTED) ?? [];
  const sums = SUMMARY_FIELDS[type];
  return (
    <>
      <Header
        kicker="Selección"
        title={`${formatCount(selection.count)} registros`}
        subtitle={`${bookLabel} · ${periodLabel}`}
      />
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {listed.length > 0 && (
          <Section title="Comprobantes">
            {listed.map((row) => (
              <div key={row.id} className="py-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{voucherIdOf(type, row)}</span>
                  <span className="tabular-nums">{formatAmount(Number(row.totalAmount) || 0)}</span>
                </div>
                <div className="truncate text-2xs text-faint">{counterpartOf(type, row)}</div>
              </div>
            ))}
            {selection.count > listed.length && (
              <p className="py-1 text-2xs text-faint">y {formatCount(selection.count - listed.length)} más</p>
            )}
          </Section>
        )}
        <Section title="Suma de la selección">
          {selection.sums ? (
            sums.map(({ field, label }, index) => {
              const isTotal = index === sums.length - 1;
              const value = selection.sums![field] ?? 0;
              return (
                <div key={field} className="grid min-h-6 grid-cols-[116px_1fr] items-center gap-2 text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className={cn('text-right tabular-nums', isTotal && 'text-sm font-semibold')}>
                    {isTotal ? formatSoles(value) : formatAmount(value)}
                  </span>
                </div>
              );
            })
          ) : (
            <p className="text-xs text-faint">Desplázate por las filas seleccionadas para sumarlas.</p>
          )}
        </Section>
      </div>
      <div className="flex shrink-0 justify-end border-t px-4 py-2.5">
        <Button variant="outline" className="text-destructive" onClick={onDiscardSelected}>
          <Trash2 />
          Descartar {formatCount(selection.count)} registros
        </Button>
      </div>
    </>
  );
}

function RecordView({
  type,
  periodLabel,
  record,
  position,
  issues,
  onSave
}: RecordInspectorProps & { record: InspectorRecord }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const emptyCount = useMemo(
    () => INVOICE_FIELDS[type].filter((f) => isEmptyValue(record[f.field])).length,
    [type, record]
  );
  const errorCount = issues?.size ?? 0;

  const startEditing = () => {
    setDraft(Object.fromEntries(INVOICE_FIELDS[type].map((f) => [f.field, toInputValue(f, record[f.field])])));
    setEditing(true);
  };

  const save = async () => {
    const changes: Record<string, unknown> = {};
    for (const field of INVOICE_FIELDS[type]) {
      const text = draft[field.field] ?? '';
      if (text === toInputValue(field, record[field.field])) continue;
      const parsed = parseCellInput(text, field.dataType, field.decimals);
      if (!parsed.ok) {
        showError(`${parsed.title}: ${field.label}`, { description: parsed.description });
        return;
      }
      changes[field.field] = parsed.value;
    }
    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      if (await onSave(record.id, changes)) setEditing(false);
    } catch {
      // The toast already explained the rejection; keep the values so they can be corrected.
    } finally {
      setSaving(false);
    }
  };

  useShortcut('KeyE', startEditing, { enabled: !editing });
  useShortcut('KeyS', () => void save(), { enabled: editing && !saving });

  const renderField = (field: InvoiceField) => {
    const value = record[field.field];
    const issue = issues?.get(field.field);
    const strong = field.field === 'totalAmount';
    return (
      <div key={field.field} className="grid min-h-6 grid-cols-[116px_1fr] items-center gap-x-2 text-xs">
        <label htmlFor={`insp-${field.field}`} className="py-0.5 leading-tight text-muted-foreground">
          {field.label}
        </label>
        {editing ? (
          <input
            id={`insp-${field.field}`}
            value={draft[field.field] ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, [field.field]: e.target.value }))}
            aria-invalid={issue ? true : undefined}
            disabled={saving}
            placeholder={field.dataType === 'date' ? 'dd/mm/aaaa' : undefined}
            className={cn(
              'h-6 w-full min-w-0 rounded-ctl bg-control px-2 text-right text-xs shadow-control tabular-nums',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
              issue && 'ring-1 ring-destructive'
            )}
          />
        ) : (
          <span
            className={cn(
              'truncate text-right tabular-nums',
              strong && 'text-sm font-semibold',
              field.field === 'sunatCorrelative' && 'font-mono text-2xs',
              isEmptyValue(value) && 'text-faint',
              issue && 'text-destructive'
            )}
            title={describeFieldValue(field, value)}
          >
            {isEmptyValue(value) ? '—' : describeFieldValue(field, value)}
          </span>
        )}
        {issue && <p className="col-span-2 mb-1 text-right text-2xs text-destructive">{issue}</p>}
      </div>
    );
  };

  const groups = FIELD_GROUPS[type];
  const visible = (names: readonly string[], editable: boolean) =>
    names
      .map((name) => fieldOf(type, name))
      .filter((f): f is InvoiceField => Boolean(f))
      .filter((f) => editable || showEmpty || !isEmptyValue(record[f.field]) || issues?.has(f.field));

  const others = visible(OTHER_FIELDS[type], false);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(e) => {
        if (editing && e.key === 'Escape') {
          e.preventDefault();
          setEditing(false);
        }
      }}
    >
      <Header
        kicker={`${voucherNameOf(record.voucherType)}${editing ? ' · editando' : ''}`}
        title={voucherIdOf(type, record)}
        subtitle={[
          position ? `Fila ${formatCount(position.index + 1)} de ${formatCount(position.count)}` : null,
          periodLabel
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {groups.map((group) => {
          const fields = visible(group.fields, editing);
          return (
            <Section key={group.title} title={group.title}>
              {fields.length > 0 ? fields.map(renderField) : <p className="text-xs text-faint">Sin datos</p>}
            </Section>
          );
        })}
        <Section title="Otros campos" aside={`${emptyCount} vacíos`}>
          {others.map(renderField)}
          <button
            type="button"
            className="mt-1 cursor-pointer text-xs text-primary transition-opacity duration-100 hover:underline
              hover:opacity-80"
            onClick={() => setShowEmpty((v) => !v)}
          >
            {showEmpty ? 'Ocultar campos vacíos' : 'Mostrar campos vacíos'}
          </button>
        </Section>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-2.5">
        {editing ? (
          <>
            <span className={cn('mr-auto text-2xs', errorCount > 0 ? 'text-destructive' : 'text-faint')}>
              {errorCount > 0 ? `${errorCount} campo${errorCount === 1 ? '' : 's'} con error` : 'Esc cancela'}
            </span>
            <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
              Descartar
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              Guardar <span className="text-2xs opacity-70">{formatShortcut('S')}</span>
            </Button>
          </>
        ) : (
          <>
            <span className="mr-auto text-2xs text-faint">Doble clic en la celda también edita</span>
            <Button variant="outline" onClick={startEditing}>
              <Pencil />
              Editar <span className="text-2xs text-faint">{formatShortcut('E')}</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
