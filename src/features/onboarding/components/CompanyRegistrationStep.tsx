import React, { useState } from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import type { CreateCompanyDto } from '@/core/domain/entities/company.entity';
import { FormRow } from './FormRow';
import { InfoNote } from './InfoNote';
import { StepDots } from './StepDots';

interface CompanyRegistrationStepProps {
  onSubmit: (data: CreateCompanyDto) => Promise<void>;
  onBack: () => void;
  isLoading: boolean;
}

export const CompanyRegistrationStep: React.FC<CompanyRegistrationStepProps> = ({ onSubmit, onBack, isLoading }) => {
  const [formData, setFormData] = useState({
    ruc: '',
    businessName: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.ruc) {
      newErrors.ruc = 'El RUC es obligatorio';
    } else if (!/^\d{11}$/.test(formData.ruc)) {
      newErrors.ruc = 'El RUC debe tener exactamente 11 dígitos numéricos';
    }

    if (!formData.businessName.trim()) {
      newErrors.businessName = 'La razón social es obligatoria';
    } else if (formData.businessName.trim().length < 3) {
      newErrors.businessName = 'La razón social debe tener al menos 3 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    await onSubmit({ ruc: formData.ruc, businessName: formData.businessName.trim() });
  };

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      <div className="flex-1 space-y-4">
        <header>
          <h1 className="text-lg font-semibold">Registra tu Empresa</h1>
          <p className="mt-1 text-sm text-muted-foreground">Ingresa los datos de tu empresa para comenzar</p>
        </header>

        <div className="max-w-md space-y-3">
          <FormRow label="RUC" htmlFor="ruc" required error={errors.ruc}>
            <Input
              id="ruc"
              type="text"
              placeholder="12345678901"
              value={formData.ruc}
              onChange={(e) => handleChange('ruc', e.target.value)}
              maxLength={11}
              disabled={isLoading}
              aria-invalid={!!errors.ruc}
              autoFocus
            />
          </FormRow>
          <FormRow label="Razón Social" htmlFor="businessName" required error={errors.businessName}>
            <Input
              id="businessName"
              type="text"
              placeholder="Nombre completo de la empresa"
              value={formData.businessName}
              onChange={(e) => handleChange('businessName', e.target.value)}
              disabled={isLoading}
              aria-invalid={!!errors.businessName}
            />
          </FormRow>
        </div>

        <InfoNote>
          Esta información se utilizará en todos tus registros contables. Asegúrate de que sea correcta.
        </InfoNote>
      </div>

      <div className="flex items-center justify-between">
        <StepDots count={2} current={2} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onBack} disabled={isLoading}>
            <ChevronLeft className="mr-1 h-3.5 w-3.5" />
            Atrás
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {isLoading ? 'Registrando...' : 'Registrar Empresa'}
          </Button>
        </div>
      </div>
    </form>
  );
};
