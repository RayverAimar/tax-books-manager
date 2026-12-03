import { useCallback, useRef, useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { NativeAlert } from './NativeAlert';

interface Pending {
  rucs: string[];
  companyRuc: string;
}

/** Asks before importing another taxpayer's vouchers; resolves true only if the user goes on anyway. */
export function useForeignRucConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const confirmForeignRuc = useCallback((rucs: string[], companyRuc: string): Promise<boolean> => {
    if (rucs.length === 0) return Promise.resolve(true);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setPending({ rucs, companyRuc });
    });
  }, []);

  const settle = (ok: boolean) => {
    resolveRef.current?.(ok);
    resolveRef.current = null;
    setPending(null);
  };

  const alert = (
    <NativeAlert
      open={pending !== null}
      onOpenChange={(open) => !open && settle(false)}
      title="El archivo es de otra empresa"
      badge="warn"
      actions={
        <>
          <Button onClick={() => settle(false)}>Cancelar</Button>
          <Button variant="outline" onClick={() => settle(true)}>
            Importar de todos modos
          </Button>
        </>
      }
    >
      <p>
        Los comprobantes son del RUC <strong>{pending?.rucs.slice(0, 3).join(', ')}</strong>
        {pending && pending.rucs.length > 3 ? ' y otros' : ''}, y la empresa abierta es{' '}
        <strong>{pending?.companyRuc}</strong>.
      </p>
      <p>Si los importas aquí, mezclarás los libros de dos contribuyentes.</p>
    </NativeAlert>
  );

  return { confirmForeignRuc, alert };
}
