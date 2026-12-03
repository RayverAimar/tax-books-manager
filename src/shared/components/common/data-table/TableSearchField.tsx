import { forwardRef, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useDebouncedValue } from '@/shared/lib/utils/use-debounced-value';
import { cn } from '@/shared/lib/utils';
import { formatShortcut } from '@/shared/components/shell/format';

interface TableSearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  autoFocus?: boolean;
  onBlur?: (text: string) => void;
}

export const TableSearchField = forwardRef<HTMLInputElement, TableSearchFieldProps>(function TableSearchField(
  { value, onChange, disabled, className, autoFocus, onBlur },
  ref
) {
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, 300);

  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Clears when the page resets the filter (period change, "Limpiar filtro").
  useEffect(() => {
    if (value === '' && text !== '') setText('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const clear = () => {
    setText('');
    onChange('');
  };

  return (
    <div className={cn('relative w-[170px] shrink-1 min-w-[110px]', className)}>
      <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
      <input
        ref={ref}
        type="search"
        value={text}
        disabled={disabled}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => onBlur?.(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          if (text) {
            e.preventDefault();
            clear();
          } else {
            e.currentTarget.blur();
          }
        }}
        placeholder="Buscar"
        aria-label="Buscar en la tabla"
        title={`Buscar en la tabla (${formatShortcut('F')})`}
        className={cn(
          'h-[26px] w-full rounded-ctl bg-control pl-7 pr-6 text-sm shadow-control placeholder:text-faint',
          'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50',
          '[&::-webkit-search-cancel-button]:hidden'
        )}
      />
      {text && (
        <button
          type="button"
          onClick={clear}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-faint
            transition-colors duration-100 hover:bg-foreground/10 hover:text-foreground"
          aria-label="Limpiar búsqueda"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
});
