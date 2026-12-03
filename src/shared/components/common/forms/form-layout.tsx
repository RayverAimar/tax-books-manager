import { forwardRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/shared/components/ui/collapsible';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { cn } from '@/shared/lib/utils';

export const selectOnClick = (e: React.MouseEvent<HTMLInputElement>) => e.currentTarget.select();

/** Today if it falls in the period; otherwise its last day, so the date never lands outside the period. */
export function defaultIssueDate(period: string | null | undefined, today = new Date()): string {
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!period || !/^\d{6}$/.test(period)) return iso(today);
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(4, 6));
  if (today.getFullYear() === year && today.getMonth() + 1 === month) return iso(today);
  return iso(new Date(year, month, 0));
}

interface FormSectionProps {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function FormSection({ title, action, className, children }: FormSectionProps) {
  return (
    <section className={cn('space-y-2.5', className)}>
      <div className="flex min-h-[22px] items-center justify-between">
        <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

interface FormRowProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}

export function FormRow({ label, htmlFor, required, hint, error, children }: FormRowProps) {
  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
      <Label htmlFor={htmlFor} className="text-right font-normal leading-tight">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {hint && <p className="col-start-2 text-2xs text-faint">{hint}</p>}
      {error && <p className="col-start-2 text-2xs text-destructive">{error}</p>}
    </div>
  );
}

const showNumberError = (e: React.FormEvent<HTMLInputElement>) =>
  e.currentTarget.setCustomValidity('Ingresa un número válido');
const clearNumberError = (e: React.FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity('');

export const NumberInput = forwardRef<HTMLInputElement, ComponentProps<typeof Input>>(
  ({ step = '0.01', ...props }, ref) => (
    <Input
      ref={ref}
      type="number"
      step={step}
      title="Ingresa un número"
      onClick={selectOnClick}
      onInvalid={showNumberError}
      onInput={clearNumberError}
      {...props}
    />
  )
);
NumberInput.displayName = 'NumberInput';

interface AdditionalFieldsProps {
  count: number;
  children: ReactNode;
}

export function AdditionalFields({ count, children }: AdditionalFieldsProps) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="space-y-3">
      <CollapsibleTrigger
        className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted-foreground
          transition-colors duration-100 hover:text-foreground"
      >
        <ChevronRight className={cn('h-3 w-3 transition-transform', open && 'rotate-90')} />
        Campos Adicionales
        <span className="font-normal text-faint">· {count} campos</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function StackedField({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={htmlFor} className="text-2xs font-normal text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
