import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WelcomeStep } from '../components/WelcomeStep';
import { CompanyRegistrationStep } from '../components/CompanyRegistrationStep';
import { StepSidebar } from '../components/StepSidebar';
import { SuccessState } from '../components/SuccessState';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { showSuccess, showError } from '@/shared/lib/utils/toast';
import type { CreateCompanyDto } from '@/core/domain/entities/company.entity';

const STEP_LABELS = ['Bienvenida', 'Tu empresa', 'Listo'];
const SUCCESS_STEP = 3;

interface OnboardingState {
  step: number;
  isRegistering: boolean;
}

export const OnboardingFlow: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { createCompany } = useCompany();
  const [state, setState] = useState<OnboardingState>({
    step: 1,
    isRegistering: false
  });

  const handleWelcomeComplete = useCallback(() => {
    setState((prev) => ({ ...prev, step: 2 }));
  }, []);

  const handleCompanyRegistration = useCallback(
    async (data: CreateCompanyDto) => {
      setState((prev) => ({ ...prev, isRegistering: true }));

      try {
        await createCompany(data.ruc, data.businessName);

        setState({ step: SUCCESS_STEP, isRegistering: false });

        showSuccess('¡Empresa registrada!', {
          description: `${data.businessName} se ha registrado exitosamente.`
        });

        setTimeout(() => {
          onComplete();
        }, 2000);
      } catch (error: unknown) {
        setState((prev) => ({ ...prev, isRegistering: false }));

        const message = error instanceof Error ? error.message : '';
        const isDuplicate =
          message.includes('UNIQUE constraint failed') ||
          message.includes('already exists') ||
          message.includes('duplicate');

        if (isDuplicate) {
          showError('Empresa ya registrada', {
            description: 'Esta empresa ya existe en el sistema. Por favor, verifica el RUC ingresado.'
          });
        } else {
          showError('Error al registrar empresa', {
            description: 'Ocurrió un problema al registrar la empresa. Por favor, intenta nuevamente.'
          });
        }
      }
    },
    [createCompany, onComplete]
  );

  const handleBack = useCallback(() => {
    setState((prev) => ({
      ...prev,
      step: Math.max(1, prev.step - 1)
    }));
  }, []);

  return (
    <div className="flex h-screen items-center justify-center bg-sidebar p-6">
      <div
        className="flex h-[min(600px,100%)] w-[min(880px,100%)] overflow-hidden rounded-sheet border border-border
          bg-popover shadow-float"
      >
        <StepSidebar steps={STEP_LABELS} current={state.step} />
        <main className="min-w-0 flex-1 p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={state.step}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="h-full"
            >
              {state.step === 1 && <WelcomeStep onNext={handleWelcomeComplete} />}
              {state.step === 2 && (
                <CompanyRegistrationStep
                  onSubmit={handleCompanyRegistration}
                  onBack={handleBack}
                  isLoading={state.isRegistering}
                />
              )}
              {state.step === SUCCESS_STEP && (
                <div className="flex h-full items-center justify-center">
                  <SuccessState title="¡Bienvenido!" description="Redirigiendo al panel principal..." />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
