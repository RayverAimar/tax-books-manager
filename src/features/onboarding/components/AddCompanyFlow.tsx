import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, ChevronLeft, KeyRound, Loader2, Search } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { SecretInput } from '@/shared/components/ui/secret-input';
import { Label } from '@/shared/components/ui/label';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { API_PERU_FAILURE_MESSAGES, ApiPeruService } from '@/core/services/api-peru.service';
import { ApiKeyStatus } from '@/shared/components/common/forms/ApiKeyStatus';
import { useApiKeyVerification } from '@/shared/components/common/forms/useApiKeyVerification';
import { showSuccess, showError } from '@/shared/lib/utils/toast';
import type { CreateCompanyDto } from '@/core/domain/entities/company.entity';
import { FormRow } from './FormRow';
import { InfoNote } from './InfoNote';
import { StepDots } from './StepDots';
import { SuccessState } from './SuccessState';

const VERIFIED_PAUSE_MS = 700;

interface AddCompanyFlowProps {
  onComplete: () => void;
  onCancel: () => void;
}

interface FlowState {
  step: number;
  hasApiKey: boolean;
  checkingApiKey: boolean;
  apiKey: string;
  ruc: string;
  businessName: string;
  isLoadingRuc: boolean;
  isRegistering: boolean;
  showSuccess: boolean;
}

export const AddCompanyFlow: React.FC<AddCompanyFlowProps> = ({ onComplete, onCancel }) => {
  const { createCompany } = useCompany();
  const [state, setState] = useState<FlowState>({
    step: 1,
    hasApiKey: false,
    checkingApiKey: true,
    apiKey: '',
    ruc: '',
    businessName: '',
    isLoadingRuc: false,
    isRegistering: false,
    showSuccess: false
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const verification = useApiKeyVerification();
  const savingApiKey = verification.state.status === 'verifying';

  useEffect(() => {
    const checkApiKey = async () => {
      try {
        const settingsRepo = RepositoryFactory.getSettingsRepository();
        const apiKey = await settingsRepo.getApiKey();

        if (apiKey) {
          setState((prev) => ({
            ...prev,
            hasApiKey: true,
            checkingApiKey: false,
            step: 2
          }));
        } else {
          setState((prev) => ({
            ...prev,
            hasApiKey: false,
            checkingApiKey: false,
            step: 1
          }));
        }
      } catch {
        setState((prev) => ({
          ...prev,
          hasApiKey: false,
          checkingApiKey: false,
          step: 1
        }));
      }
    };

    checkApiKey();
  }, []);

  const handleSaveApiKey = async () => {
    if (!state.apiKey.trim()) {
      setErrors({ apiKey: 'Por favor ingrese una API Key válida' });
      return;
    }

    const saved = await verification.saveIfValid(state.apiKey);
    if (!saved) return;

    showSuccess('API Key verificada y guardada');
    window.setTimeout(() => setState((prev) => ({ ...prev, hasApiKey: true, step: 2 })), VERIFIED_PAUSE_MS);
  };

  const handleSkipApiKey = () => {
    setState((prev) => ({ ...prev, step: 2 }));
  };

  const handleLookupRuc = useCallback(async () => {
    if (!/^\d{11}$/.test(state.ruc)) {
      setErrors({ ruc: 'El RUC debe tener exactamente 11 dígitos' });
      return;
    }

    try {
      setState((prev) => ({ ...prev, isLoadingRuc: true }));
      setErrors({});

      const settingsRepo = RepositoryFactory.getSettingsRepository();
      const apiKey = await settingsRepo.getApiKey();

      if (!apiKey) {
        setErrors({ ruc: 'No se ha configurado una API Key' });
        setState((prev) => ({ ...prev, isLoadingRuc: false }));
        return;
      }

      const result = await ApiPeruService.queryRuc(state.ruc, apiKey);

      setState((prev) => ({
        ...prev,
        businessName: result.razon_social,
        isLoadingRuc: false
      }));
    } catch (error) {
      setState((prev) => ({ ...prev, isLoadingRuc: false }));
      const reason = ApiPeruService.classifyError(error);
      if (reason === 'invalid-key') {
        RepositoryFactory.getSettingsRepository()
          .clearApiKeyVerified()
          .catch(() => undefined);
      }
      setErrors({ ruc: `${API_PERU_FAILURE_MESSAGES[reason]} Ingresa la razón social manualmente.` });
    }
  }, [state.ruc]);

  const validateCompanyForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!state.ruc) {
      newErrors.ruc = 'El RUC es obligatorio';
    } else if (!/^\d{11}$/.test(state.ruc)) {
      newErrors.ruc = 'El RUC debe tener exactamente 11 dígitos numéricos';
    }

    if (!state.businessName.trim()) {
      newErrors.businessName = 'La razón social es obligatoria';
    } else if (state.businessName.trim().length < 3) {
      newErrors.businessName = 'La razón social debe tener al menos 3 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateCompanyForm()) {
      return;
    }

    try {
      setState((prev) => ({ ...prev, isRegistering: true }));

      const companyData: CreateCompanyDto = {
        ruc: state.ruc,
        businessName: state.businessName.trim()
      };

      await createCompany(companyData.ruc, companyData.businessName);

      setState((prev) => ({
        ...prev,
        isRegistering: false,
        showSuccess: true
      }));

      showSuccess('Empresa registrada correctamente');

      setTimeout(() => {
        onComplete();
      }, 2000);
    } catch (error) {
      setState((prev) => ({ ...prev, isRegistering: false }));

      const errorMessage = error instanceof Error ? error.message : String(error);

      if (
        errorMessage.includes('UNIQUE constraint failed') ||
        errorMessage.includes('already exists') ||
        errorMessage.includes('duplicate') ||
        errorMessage.includes('companies.ruc')
      ) {
        setErrors({ ruc: 'Este RUC ya está registrado en el sistema' });
      } else {
        showError('Error al registrar la empresa');
      }
    }
  };

  const fade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.12 }
  };

  if (state.checkingApiKey) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Verificando configuración...
      </div>
    );
  }

  const rucIsValid = /^\d{11}$/.test(state.ruc);
  const busy = state.isRegistering || state.isLoadingRuc;

  return (
    <div className="p-5">
      <AnimatePresence mode="wait" initial={false}>
        {state.step === 1 && !state.showSuccess && (
          <motion.div key="api-key" {...fade}>
            <header className="mb-4 pr-6">
              <KeyRound className="mb-3 h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold">API Key de SUNAT (Opcional)</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Configura tu API Key para autocompletar datos de RUC
              </p>
            </header>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="apiKey" className="text-sm font-normal">
                  API Key de PeruAPI.com
                </Label>
                <SecretInput
                  id="apiKey"
                  placeholder="Ingrese su API Key"
                  value={state.apiKey}
                  onChange={(e) => {
                    setState((prev) => ({ ...prev, apiKey: e.target.value }));
                    if (errors.apiKey) setErrors({});
                    verification.reset();
                  }}
                  disabled={savingApiKey}
                  aria-invalid={!!errors.apiKey}
                  autoFocus
                />
                <ApiKeyStatus state={verification.state} />
                {errors.apiKey ? (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.apiKey}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Obtenga su API Key en{' '}
                    <a
                      href="https://peruapi.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-pointer text-primary transition-colors duration-100 hover:underline"
                    >
                      https://peruapi.com
                    </a>
                  </p>
                )}
              </div>

              <InfoNote>
                <strong className="font-semibold text-foreground">Nota:</strong> La API Key permite buscar
                automáticamente la razón social de empresas. Este paso es opcional y puedes omitirlo.
              </InfoNote>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancelar
              </Button>
              <StepDots count={2} current={1} />
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={handleSkipApiKey}>
                  Omitir
                </Button>
                <Button onClick={handleSaveApiKey} disabled={savingApiKey || !state.apiKey.trim()}>
                  {savingApiKey ? 'Verificando…' : 'Verificar y Continuar'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {state.step === 2 && !state.showSuccess && (
          <motion.div key="company" {...fade}>
            <header className="mb-4 pr-6">
              <Building2 className="mb-3 h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold">Registra tu Empresa</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Ingresa los datos de tu empresa para comenzar</p>
            </header>

            <form onSubmit={handleRegisterCompany} className="space-y-3">
              <FormRow
                label="RUC"
                htmlFor="ruc"
                required
                error={errors.ruc}
                status={state.isLoadingRuc ? 'Consultando SUNAT…' : undefined}
                action={
                  state.hasApiKey && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleLookupRuc}
                      disabled={busy || !rucIsValid}
                      title="Buscar razón social en SUNAT"
                      aria-label="Buscar razón social en SUNAT"
                    >
                      {state.isLoadingRuc ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )
                }
              >
                <Input
                  id="ruc"
                  type="text"
                  placeholder="12345678901"
                  value={state.ruc}
                  onChange={(e) => {
                    setState((prev) => ({ ...prev, ruc: e.target.value }));
                    if (errors.ruc) {
                      const { ruc: _ruc, ...rest } = errors;
                      setErrors(rest);
                    }
                  }}
                  maxLength={11}
                  disabled={busy}
                  aria-invalid={!!errors.ruc}
                  autoFocus
                />
              </FormRow>

              <FormRow label="Razón Social" htmlFor="businessName" required error={errors.businessName}>
                <Input
                  id="businessName"
                  type="text"
                  placeholder="Nombre completo de la empresa"
                  value={state.businessName}
                  onChange={(e) => {
                    setState((prev) => ({ ...prev, businessName: e.target.value }));
                    if (errors.businessName) setErrors({});
                  }}
                  disabled={busy}
                  aria-invalid={!!errors.businessName}
                />
              </FormRow>

              <InfoNote>
                Esta información se utilizará en todos tus registros contables. Asegúrate de que sea correcta.
              </InfoNote>

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (state.hasApiKey) {
                      onCancel();
                    } else {
                      setState((prev) => ({ ...prev, step: 1 }));
                    }
                  }}
                  disabled={busy}
                >
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                  {state.hasApiKey ? 'Cancelar' : 'Atrás'}
                </Button>
                {!state.hasApiKey && <StepDots count={2} current={2} />}
                <Button type="submit" disabled={busy}>
                  {state.isRegistering && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {state.isRegistering ? 'Registrando...' : 'Registrar Empresa'}
                </Button>
              </div>
            </form>
          </motion.div>
        )}

        {state.showSuccess && (
          <motion.div key="success" {...fade} className="flex min-h-[180px] items-center justify-center">
            <SuccessState title="¡Empresa Registrada!" description="Redirigiendo al panel principal..." />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
