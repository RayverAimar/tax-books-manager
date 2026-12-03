import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { cn } from '@/shared/lib/utils';
import { Input } from './input';

type SecretInputProps = Omit<React.ComponentProps<'input'>, 'type'>;

const SecretInput = React.forwardRef<HTMLInputElement, SecretInputProps>(({ className, disabled, ...props }, ref) => {
  const [visible, setVisible] = React.useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        className={cn('pr-8', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        aria-label={visible ? 'Ocultar clave' : 'Mostrar clave'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-7 items-center justify-center rounded-r-ctl text-muted-foreground
          hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        <Icon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
});
SecretInput.displayName = 'SecretInput';

export { SecretInput };
