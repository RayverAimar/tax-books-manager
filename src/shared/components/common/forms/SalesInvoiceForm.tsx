import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Info, Loader2, Search } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { DatePicker } from '@/shared/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { formatShortcut } from '@/shared/components/shell/format';
import {
  AdditionalFields,
  FormRow,
  FormSection,
  NumberInput,
  StackedField,
  selectOnClick,
  defaultIssueDate
} from './form-layout';
import { API_PERU_FAILURE_MESSAGES, ApiPeruService } from '@/core/services/api-peru.service';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import type { SalesInvoiceFormData } from '@/features/sales/lib/sales-transform';

const ADDITIONAL_FIELDS: { name: keyof SalesInvoiceFormData; label: string }[] = [
  { name: 'exportValue', label: 'Valor Facturado Exportación' },
  { name: 'taxableBaseDiscount', label: 'Dscto BI' },
  { name: 'vatDiscount', label: 'Dscto IGV/IPM' },
  { name: 'exemptAmount', label: 'Mto Exonerado' },
  { name: 'unaffectedAmount', label: 'Mto Inafecto' },
  { name: 'selectiveConsumptionTax', label: 'ISC' },
  { name: 'riceVatBase', label: 'BI Grav IVAP' },
  { name: 'riceVat', label: 'IVAP' },
  { name: 'plasticBagTax', label: 'ICBPER' },
  { name: 'otherTaxes', label: 'Otros Tributos' }
];

const FILLED = { shouldValidate: true, shouldDirty: true } as const;

interface SalesInvoiceFormProps {
  onSubmit: (data: SalesInvoiceFormData) => void | Promise<void>;
  onCancel?: () => void;
  defaultValues?: Partial<SalesInvoiceFormData>;
}

export function SalesInvoiceForm({ onSubmit, onCancel, defaultValues }: SalesInvoiceFormProps) {
  const { company } = useCompany();
  const { selectedPeriod } = usePeriod();

  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditingCompanyInfo, setIsEditingCompanyInfo] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    clearErrors,
    trigger,
    formState: { errors }
  } = useForm<SalesInvoiceFormData>({
    mode: 'onTouched',
    defaultValues: {
      ruc: company?.ruc || '',
      businessName: company?.businessName || '',
      period: selectedPeriod || '',
      issueDate: defaultIssueDate(selectedPeriod),
      dueDate: undefined,
      voucherType: '01', // Default to factura
      voucherSeries: 'F001',
      voucherNumber: '',
      customerDocType: '6', // Default to RUC
      customerDocNumber: '',
      customerName: '',
      totalAmount: '0.00',
      vatPercentage: '18',
      taxableBase: '0.00',
      vatAmount: '0.00',
      exportValue: '0.00',
      taxableBaseDiscount: '0.00',
      vatDiscount: '0.00',
      exemptAmount: '0.00',
      unaffectedAmount: '0.00',
      selectiveConsumptionTax: '0.00',
      riceVatBase: '0.00',
      riceVat: '0.00',
      plasticBagTax: '0.00',
      otherTaxes: '0.00',
      currency: 'PEN',
      exchangeRate: '1.000',
      voucherStatus: '1',
      ...defaultValues
    }
  });

  const voucherType = watch('voucherType');
  const voucherStatus = watch('voucherStatus');
  const customerDocType = watch('customerDocType');
  const customerDocNumber = watch('customerDocNumber');
  const totalAmount = watch('totalAmount');
  const vatPercentage = watch('vatPercentage');

  useEffect(() => {
    if (voucherType === '01') {
      setValue('voucherSeries', 'F001');
    } else if (voucherType === '03') {
      setValue('voucherSeries', 'B001');
    }
  }, [voucherType, setValue]);

  useEffect(() => {
    setValue('customerDocNumber', '');
    setValue('customerName', '');
    clearErrors(['customerDocNumber', 'customerName']);
    setLookupError(null);
  }, [customerDocType, setValue, clearErrors]);

  useEffect(() => {
    const total = parseFloat(totalAmount || '0') || 0;
    const vat = parseFloat(vatPercentage || '18') || 18;

    if (total > 0) {
      // Total = Base + VAT, so Base = Total / (1 + VAT/100)
      const base = total / (1 + vat / 100);
      const vatAmount = total - base;

      setValue('taxableBase', base.toFixed(2));
      setValue('vatAmount', vatAmount.toFixed(2));
    } else {
      setValue('taxableBase', '0.00');
      setValue('vatAmount', '0.00');
    }
  }, [totalAmount, vatPercentage, setValue]);

  const handleLookup = async () => {
    if (!customerDocNumber) {
      setLookupError('Ingrese un número de documento');
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);

    try {
      const settingsRepo = RepositoryFactory.getSettingsRepository();
      const apiKey = await settingsRepo.getApiKey();
      if (!apiKey || apiKey.trim() === '') {
        setLookupError('API Key no configurada. Configure su API Key en Configuración.');
        return;
      }

      if (customerDocType === '6') {
        if (!ApiPeruService.isValidRuc(customerDocNumber)) {
          setLookupError('RUC inválido (11 dígitos + dígito verificador)');
          return;
        }
        const data = await ApiPeruService.queryRuc(customerDocNumber, apiKey);
        setValue('customerName', data.razon_social, FILLED);
      } else if (customerDocType === '1') {
        if (!ApiPeruService.isValidDni(customerDocNumber)) {
          setLookupError('DNI inválido (debe tener 8 dígitos)');
          return;
        }
        const data = await ApiPeruService.queryDni(customerDocNumber, apiKey);
        setValue('customerName', data.cliente, FILLED);
      } else {
        setLookupError('Tipo de documento no soportado para consulta automática');
      }
    } catch (error) {
      const reason = ApiPeruService.classifyError(error);
      if (reason === 'invalid-key') {
        RepositoryFactory.getSettingsRepository()
          .clearApiKeyVerified()
          .catch(() => undefined);
      }
      setLookupError(API_PERU_FAILURE_MESSAGES[reason]);
    } finally {
      setIsLookingUp(false);
    }
  };

  const setSelect = (name: 'voucherType' | 'voucherStatus' | 'customerDocType', value: string) =>
    setValue(name, value, { shouldDirty: true });

  const docNumberField = register('customerDocNumber', { required: 'Documento requerido' });

  const onFormSubmit = async (data: SalesInvoiceFormData) => {
    setIsSubmitting(true);
    try {
      await onSubmit(data);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitOnShortcut = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void handleSubmit(onFormSubmit)();
    }
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} onKeyDown={submitOnShortcut} className="space-y-5">
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
        <div className="space-y-5">
          <FormSection
            title="Información del Emisor"
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingCompanyInfo(!isEditingCompanyInfo)}
              >
                {isEditingCompanyInfo ? 'Bloquear' : 'Editar'}
              </Button>
            }
          >
            <FormRow label="RUC del Emisor" htmlFor="ruc">
              <Input id="ruc" {...register('ruc')} readOnly={!isEditingCompanyInfo} />
            </FormRow>
            <FormRow label="Razón Social del Emisor" htmlFor="businessName">
              <Input id="businessName" {...register('businessName')} readOnly={!isEditingCompanyInfo} />
            </FormRow>
            <FormRow label="Periodo Tributario" htmlFor="period" hint="Periodo actual seleccionado">
              <Input id="period" {...register('period')} readOnly placeholder="YYYYMM" />
            </FormRow>
          </FormSection>

          <FormSection title="Datos del Comprobante" className="border-t border-rule pt-4">
            <FormRow label="Fecha de Emisión" htmlFor="issueDate" required error={errors.issueDate?.message}>
              <Controller
                name="issueDate"
                control={control}
                rules={{ required: 'Fecha requerida' }}
                render={({ field }) => (
                  <DatePicker
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      void trigger('issueDate');
                    }}
                    placeholder="dd/mm/yyyy"
                  />
                )}
              />
            </FormRow>
            <FormRow label="Fecha de Vencimiento/Pago" htmlFor="dueDate">
              <Controller
                name="dueDate"
                control={control}
                render={({ field }) => (
                  <DatePicker value={field.value} onChange={field.onChange} placeholder="dd/mm/yyyy" />
                )}
              />
            </FormRow>
            <FormRow label="Tipo de Comprobante" htmlFor="voucherType" required>
              <Select value={voucherType} onValueChange={(value) => setSelect('voucherType', value)}>
                <SelectTrigger id="voucherType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="01">01 - Factura</SelectItem>
                  <SelectItem value="03">03 - Boleta</SelectItem>
                </SelectContent>
              </Select>
            </FormRow>
            <FormRow label="Estado del Comprobante" htmlFor="voucherStatus" required>
              <Select value={voucherStatus ?? '1'} onValueChange={(value) => setSelect('voucherStatus', value)}>
                <SelectTrigger id="voucherStatus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Registrado</SelectItem>
                  <SelectItem value="2">2 - Anulado</SelectItem>
                  <SelectItem value="8">8 - Periodo anterior no anotado</SelectItem>
                  <SelectItem value="9">9 - Periodo anterior anotado incorrectamente</SelectItem>
                  <SelectItem value="0">0 - Cierre o anulación de serie</SelectItem>
                </SelectContent>
              </Select>
            </FormRow>
            <FormRow
              label="Serie del Comprobante"
              htmlFor="voucherSeries"
              required
              error={errors.voucherSeries?.message}
            >
              <Input
                id="voucherSeries"
                onClick={selectOnClick}
                {...register('voucherSeries', { required: 'Serie requerida' })}
                placeholder="F001 o B001"
                maxLength={4}
              />
            </FormRow>
            <FormRow
              label="Número del Comprobante"
              htmlFor="voucherNumber"
              required
              error={errors.voucherNumber?.message}
            >
              <Input
                id="voucherNumber"
                onClick={selectOnClick}
                {...register('voucherNumber', { required: 'Número requerido' })}
                placeholder="00000001"
                maxLength={20}
              />
            </FormRow>
          </FormSection>
        </div>

        <div className="space-y-5">
          <FormSection title="Datos del Cliente">
            <FormRow label="Tipo de Documento" htmlFor="customerDocType" required>
              <Select value={customerDocType} onValueChange={(value) => setSelect('customerDocType', value)}>
                <SelectTrigger id="customerDocType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - DNI</SelectItem>
                  <SelectItem value="6">6 - RUC</SelectItem>
                </SelectContent>
              </Select>
            </FormRow>
            <FormRow
              label="Número de Documento"
              htmlFor="customerDocNumber"
              required
              error={errors.customerDocNumber?.message}
            >
              <div className="flex gap-2">
                <Input
                  id="customerDocNumber"
                  onClick={selectOnClick}
                  {...docNumberField}
                  placeholder={customerDocType === '6' ? '11 dígitos (RUC)' : '8 dígitos (DNI)'}
                  maxLength={customerDocType === '6' ? 11 : 8}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, '');
                    return docNumberField.onChange(e);
                  }}
                />
                <Button
                  type="button"
                  onClick={handleLookup}
                  disabled={isLookingUp || !customerDocNumber}
                  variant="secondary"
                  className="shrink-0"
                >
                  {isLookingUp ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Consultando...
                    </>
                  ) : (
                    <>
                      <Search />
                      Buscar
                    </>
                  )}
                </Button>
              </div>
            </FormRow>
            {lookupError && (
              <Alert variant="destructive" className="py-2">
                <AlertDescription className="text-xs">{lookupError}</AlertDescription>
              </Alert>
            )}
            <FormRow
              label="Apellidos y Nombres / Razón Social"
              htmlFor="customerName"
              required
              error={errors.customerName?.message}
            >
              <Input
                id="customerName"
                onClick={selectOnClick}
                {...register('customerName', { required: 'Nombre/Razón Social requerido' })}
                placeholder="Nombre completo o razón social del cliente"
              />
            </FormRow>
          </FormSection>

          <FormSection title="Montos y Cálculos" className="border-t border-rule pt-4">
            <FormRow
              label="Total Comprobante de Pago"
              htmlFor="totalAmount"
              required
              error={errors.totalAmount?.message}
            >
              <NumberInput
                id="totalAmount"
                {...register('totalAmount', { required: 'Total requerido' })}
                placeholder="0.00"
              />
            </FormRow>
            <FormRow label="IGV %" htmlFor="vatPercentage" required error={errors.vatPercentage?.message}>
              <NumberInput
                id="vatPercentage"
                step="1"
                {...register('vatPercentage', { required: 'IGV requerido' })}
                placeholder="18"
              />
            </FormRow>
            <FormRow
              label="Base Imponible Gravada"
              htmlFor="taxableBase"
              hint="Calculado automáticamente: Total / (1 + IGV/100)"
            >
              <Input id="taxableBase" {...register('taxableBase')} readOnly />
            </FormRow>
            <FormRow label="Monto IGV" htmlFor="vatAmount" hint="Calculado automáticamente: Total - Base">
              <Input id="vatAmount" {...register('vatAmount')} readOnly />
            </FormRow>
          </FormSection>
        </div>
      </div>

      <div className="border-t border-rule pt-3">
        <AdditionalFields count={ADDITIONAL_FIELDS.length + 2}>
          {ADDITIONAL_FIELDS.map(({ name, label }) => (
            <StackedField key={name} label={label} htmlFor={name}>
              <NumberInput id={name} {...register(name)} placeholder="0.00" />
            </StackedField>
          ))}
          <StackedField label="Moneda" htmlFor="currency">
            <Input id="currency" onClick={selectOnClick} {...register('currency')} placeholder="PEN" maxLength={3} />
          </StackedField>
          <StackedField label="Tipo de Cambio" htmlFor="exchangeRate">
            <NumberInput id="exchangeRate" step="0.001" {...register('exchangeRate')} placeholder="1.000" />
          </StackedField>
        </AdditionalFields>
      </div>

      <div className="flex items-center gap-2 rounded-ctl bg-muted px-3 py-2 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <p>
          <strong className="font-semibold">Tip:</strong> Puedes añadir o editar campos adicionales directamente en la
          tabla después de crear el registro.
        </p>
      </div>

      <div
        className="sticky -bottom-5 z-10 -mx-5 -mb-5 flex items-center justify-between gap-3 border-t bg-popover px-5
          py-3"
      >
        <span className="text-xs text-faint">{formatShortcut('↵')} guarda · Esc cancela</span>
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" />
                Guardando...
              </>
            ) : (
              'Guardar Registro'
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
