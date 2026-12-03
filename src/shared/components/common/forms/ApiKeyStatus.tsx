import { format } from 'date-fns';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { API_PERU_FAILURE_MESSAGES } from '@/core/services/api-peru.service';
import type { ApiKeyVerification } from './useApiKeyVerification';

const STORAGE_MESSAGE = 'No se pudo guardar la API Key.';

interface ApiKeyStatusProps {
  state: ApiKeyVerification;
  onRetry?: () => void;
}

export function ApiKeyStatus({ state, onRetry }: ApiKeyStatusProps) {
  if (state.status === 'idle') return null;

  const retry = onRetry && state.status !== 'verifying' && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-5 cursor-pointer px-1.5 text-xs transition-colors duration-100"
      onClick={onRetry}
    >
      Probar de nuevo
    </Button>
  );

  return (
    <p role="status" className="flex items-center gap-1.5 text-xs">
      {state.status === 'verifying' && (
        <>
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Verificando…</span>
        </>
      )}
      {state.status === 'verified' && (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-pos" />
          <span className="text-pos">
            {state.fresh ? 'Verificada · ' : 'Verificada el '}
            {format(new Date(state.at), 'dd/MM/yyyy HH:mm')}
          </span>
        </>
      )}
      {state.status === 'failed' && (
        <>
          <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />
          <span className="text-destructive">
            {state.reason === 'storage' ? STORAGE_MESSAGE : API_PERU_FAILURE_MESSAGES[state.reason]}
          </span>
        </>
      )}
      {retry}
    </p>
  );
}
