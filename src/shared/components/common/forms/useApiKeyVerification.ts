import { useCallback, useState } from 'react';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { ApiPeruService, type ApiPeruFailure } from '@/core/services/api-peru.service';

export type ApiKeyVerification =
  | { status: 'idle' }
  | { status: 'verifying' }
  | { status: 'verified'; at: string; fresh: boolean }
  | { status: 'failed'; reason: ApiPeruFailure | 'storage' };

const IDLE: ApiKeyVerification = { status: 'idle' };

export function useApiKeyVerification() {
  const [state, setState] = useState<ApiKeyVerification>(IDLE);

  const reset = useCallback(() => setState(IDLE), []);

  const load = useCallback(async () => {
    try {
      const at = await RepositoryFactory.getSettingsRepository().getApiKeyVerifiedAt();
      setState(at ? { status: 'verified', at, fresh: false } : IDLE);
    } catch {
      setState(IDLE);
    }
  }, []);

  const run = useCallback(async (apiKey: string, mode: 'save' | 'retest'): Promise<boolean> => {
    setState({ status: 'verifying' });
    const check = await ApiPeruService.verifyApiKey(apiKey);
    const repo = RepositoryFactory.getSettingsRepository();
    try {
      if (!check.ok) {
        if (mode === 'retest' && check.reason === 'invalid-key') await repo.clearApiKeyVerified();
        setState({ status: 'failed', reason: check.reason });
        return false;
      }
      if (mode === 'save') await repo.setApiKey(apiKey);
      const at = await repo.markApiKeyVerified();
      setState({ status: 'verified', at, fresh: true });
      return true;
    } catch {
      setState({ status: 'failed', reason: 'storage' });
      return false;
    }
  }, []);

  const saveIfValid = useCallback((apiKey: string) => run(apiKey.trim(), 'save'), [run]);
  const retest = useCallback((apiKey: string) => run(apiKey.trim(), 'retest'), [run]);

  return { state, reset, load, saveIfValid, retest };
}
