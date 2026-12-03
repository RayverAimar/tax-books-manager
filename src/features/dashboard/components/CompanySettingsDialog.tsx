import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Building, Key, CheckCircle2, AlertTriangle, Database, Upload, Download, Info, Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/components/ui/dialog';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { SecretInput } from '@/shared/components/ui/secret-input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { NativeAlert } from '@/shared/components/common/dialogs/NativeAlert';
import { FormRow } from '@/shared/components/common/forms/form-layout';
import { ApiKeyStatus } from '@/shared/components/common/forms/ApiKeyStatus';
import { useApiKeyVerification } from '@/shared/components/common/forms/useApiKeyVerification';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { BulkImportDialog } from './BulkImportDialog';
import { BulkExportDialog } from './BulkExportDialog';
import { showSuccess, showError } from '@/shared/lib/utils/toast';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';

interface CompanySettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showBulkActions?: boolean;
}

interface CompanyFormData {
  taxId: string;
  businessName: string;
}

const TAB_TITLES: Record<string, string> = {
  company: 'Empresa',
  'api-key': 'API Key SUNAT',
  data: 'Datos'
};

const SectionHeader = ({ title, description }: { title: string; description: string }) => (
  <div>
    <h3 className="text-sm font-semibold">{title}</h3>
    <p className="text-xs text-muted-foreground">{description}</p>
  </div>
);

const TAB_TRIGGER_CLASS = [
  'h-[50px] min-w-[80px] flex-col gap-0.5 px-2 text-2xs cursor-pointer transition-colors duration-100',
  'data-[state=active]:bg-nav-active data-[state=active]:shadow-none'
].join(' ');

interface DataActionProps {
  title: string;
  description: string;
  buttonLabel: string;
  icon: typeof Upload;
  onAction: () => void;
}

const DataAction = ({ title, description, buttonLabel, icon: Icon, onAction }: DataActionProps) => (
  <div className="flex items-center justify-between gap-6 py-3 first:pt-0">
    <div className="space-y-0.5">
      <h4 className="text-sm font-medium">{title}</h4>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
    <Button variant="outline" className="shrink-0" onClick={onAction}>
      <Icon />
      {buttonLabel}
    </Button>
  </div>
);

export const CompanySettingsDialog: React.FC<CompanySettingsDialogProps> = ({
  open,
  onOpenChange,
  showBulkActions = false
}) => {
  const { company, updateCompany } = useCompany();
  const [activeTab, setActiveTab] = useState('company');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showUnsavedWarning, setShowUnsavedWarning] = useState(false);

  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

  const {
    register: registerCompany,
    handleSubmit: handleSubmitCompany,
    reset: resetCompany,
    formState: { isDirty: isCompanyDirty }
  } = useForm<CompanyFormData>({
    defaultValues: {
      taxId: company?.ruc || '',
      businessName: company?.businessName || ''
    }
  });

  const [apiKey, setApiKey] = useState('');
  const [initialApiKey, setInitialApiKey] = useState('');
  const [hasUserKey, setHasUserKey] = useState(false);
  const [isLoadingApiKey, setIsLoadingApiKey] = useState(true);

  const verification = useApiKeyVerification();
  const isApiKeyDirty = apiKey !== initialApiKey;
  const hasUnsavedChanges = isCompanyDirty || isApiKeyDirty;

  const loadApiKey = async () => {
    try {
      setIsLoadingApiKey(true);
      const settingsRepo = RepositoryFactory.getSettingsRepository();
      const userKey = await settingsRepo.getApiKey();
      const keyValue = userKey || '';
      setApiKey(keyValue);
      setInitialApiKey(keyValue);
      setHasUserKey(Boolean(userKey));
      if (userKey) await verification.load();
      else verification.reset();
    } catch {
      // Best-effort load: ignore failures
    } finally {
      setIsLoadingApiKey(false);
    }
  };

  useEffect(() => {
    if (open && company) {
      resetCompany({
        taxId: company.ruc,
        businessName: company.businessName
      });
      loadApiKey();
    }
  }, [open, company, resetCompany]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && hasUnsavedChanges) {
      setShowUnsavedWarning(true);
    } else {
      onOpenChange(newOpen);
      setActiveTab('company');
    }
  };

  const confirmClose = () => {
    setShowUnsavedWarning(false);
    onOpenChange(false);
    setActiveTab('company');
  };

  const cancelClose = () => {
    setShowUnsavedWarning(false);
  };

  const onSubmitCompany = async (data: CompanyFormData) => {
    if (!company) return;

    try {
      setIsSubmitting(true);

      await updateCompany(company.id, data.businessName);

      showSuccess('Datos de empresa actualizados correctamente');
      resetCompany(data);
    } catch {
      showError('Error al actualizar la empresa');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      showError('Por favor ingrese una API Key válida');
      return;
    }

    setIsSubmitting(true);
    const saved = await verification.saveIfValid(apiKey);
    setIsSubmitting(false);
    if (!saved) return;
    setApiKey(apiKey.trim());
    setInitialApiKey(apiKey.trim());
    setHasUserKey(true);
    showSuccess('API Key verificada y guardada');
  };

  const handleApiKeyChange = (value: string) => {
    setApiKey(value);
    verification.reset();
  };

  const handleDiscardApiKey = () => {
    setApiKey(initialApiKey);
    if (initialApiKey) void verification.load();
    else verification.reset();
  };

  if (!company) {
    return null;
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="flex min-h-[420px] flex-col gap-0 p-0 sm:max-w-[640px]">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-1 flex-col">
            <div className="border-b border-border px-5 pb-2 pt-3">
              <DialogTitle className="mb-2 text-center text-sm font-semibold">
                Configuración · {TAB_TITLES[activeTab]}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Gestiona la información de tu empresa y configuración de SUNAT
              </DialogDescription>
              <TabsList className="mx-auto flex h-auto justify-center gap-1 bg-transparent p-0 shadow-none">
                <TabsTrigger value="company" className={TAB_TRIGGER_CLASS}>
                  <Building className="h-5 w-5" />
                  Empresa
                </TabsTrigger>
                <TabsTrigger value="api-key" className={TAB_TRIGGER_CLASS}>
                  <Key className="h-5 w-5" />
                  API Key SUNAT
                </TabsTrigger>
                {showBulkActions && (
                  <TabsTrigger value="data" className={TAB_TRIGGER_CLASS}>
                    <Database className="h-5 w-5" />
                    Datos
                  </TabsTrigger>
                )}
              </TabsList>
            </div>

            <TabsContent value="company" className="m-0 p-5">
              <form onSubmit={handleSubmitCompany(onSubmitCompany)} className="space-y-4">
                <SectionHeader
                  title="Información de Empresa"
                  description="Estos datos se usan para autocompletar registros de compras y ventas"
                />

                <div
                  className="flex items-start gap-2 rounded-ctl border border-warn-line bg-warn-bg px-3 py-2 text-xs
                    text-warn"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>
                    <strong className="font-semibold">Importante:</strong> El RUC y Razón Social se utilizan por defecto
                    en los registros de compras y ventas. Asegúrese de que los datos sean correctos.
                  </p>
                </div>

                <FormRow label="RUC" htmlFor="taxId" hint="El RUC no puede ser modificado">
                  <div className="relative">
                    <Input id="taxId" {...registerCompany('taxId')} readOnly className="pr-7" />
                    <Lock className="absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-faint" />
                  </div>
                </FormRow>

                <FormRow
                  label="Razón Social"
                  htmlFor="businessName"
                  hint="Este es el nombre oficial de tu empresa que aparecerá en los registros"
                >
                  <Input
                    id="businessName"
                    {...registerCompany('businessName')}
                    placeholder="Nombre de la empresa"
                    disabled={isSubmitting}
                  />
                </FormRow>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetCompany()}
                    disabled={!isCompanyDirty || isSubmitting}
                  >
                    Descartar
                  </Button>
                  <Button type="submit" disabled={!isCompanyDirty || isSubmitting}>
                    {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="api-key" className="m-0 p-5">
              <div className="space-y-4">
                <SectionHeader
                  title="API Key de SUNAT"
                  description="Configura tu API Key para búsquedas automáticas de RUC"
                />

                {!isLoadingApiKey &&
                  (hasUserKey ? (
                    <div className="flex items-center gap-2 rounded-ctl bg-tint px-3 py-2 text-xs text-tint-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      API Key personalizada configurada correctamente
                    </div>
                  ) : (
                    <div
                      className="flex items-center gap-2 rounded-ctl bg-muted px-3 py-2 text-xs text-muted-foreground"
                    >
                      <Info className="h-3.5 w-3.5 shrink-0" />
                      Aún no hay API Key. Sin ella, Buscar no puede traer la razón social desde SUNAT.
                    </div>
                  ))}

                <FormRow
                  label="API Key de PeruAPI.com"
                  htmlFor="apiKey"
                  hint={
                    <>
                      Obtenga su API Key en{' '}
                      <a
                        href="https://peruapi.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer text-primary transition-colors duration-100 hover:underline"
                      >
                        https://peruapi.com
                      </a>
                    </>
                  }
                >
                  <div className="space-y-1.5">
                    <SecretInput
                      id="apiKey"
                      placeholder="Ingrese su API Key"
                      value={apiKey}
                      onChange={(e) => handleApiKeyChange(e.target.value)}
                      disabled={isSubmitting || isLoadingApiKey}
                      className="font-mono"
                    />
                    <ApiKeyStatus
                      state={verification.state}
                      onRetry={hasUserKey && !isApiKeyDirty ? () => void verification.retest(initialApiKey) : undefined}
                    />
                  </div>
                </FormRow>

                <div className="flex items-start gap-2 rounded-ctl bg-muted px-3 py-2 text-xs text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>
                    <strong className="font-semibold">Nota:</strong> Esta API Key se utiliza para buscar nombres y
                    razones sociales en SUNAT y autocompletar campos. Es compartida entre todas las empresas.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDiscardApiKey}
                    disabled={!isApiKeyDirty || isSubmitting}
                  >
                    Descartar
                  </Button>
                  <Button onClick={handleSaveApiKey} disabled={!isApiKeyDirty || isSubmitting || !apiKey.trim()}>
                    {verification.state.status === 'verifying' ? 'Verificando…' : 'Guardar API Key'}
                  </Button>
                </div>
              </div>
            </TabsContent>

            {showBulkActions && (
              <TabsContent value="data" className="m-0 p-5">
                <div className="space-y-4">
                  <SectionHeader
                    title="Gestión de Datos"
                    description="Importa o exporta datos históricos de compras y ventas"
                  />
                  <div className="divide-y divide-rule">
                    <DataAction
                      icon={Upload}
                      title="Importar Datos Históricos"
                      description={
                        'Carga archivos ZIP con registros de compras y ventas de múltiples periodos. ' +
                        'Útil para migrar datos históricos o restaurar backups.'
                      }
                      buttonLabel="Importar Datos…"
                      onAction={() => setShowImportDialog(true)}
                    />
                    <DataAction
                      icon={Download}
                      title="Exportar Datos Históricos"
                      description={
                        'Descarga todos tus registros en un archivo ZIP organizado por periodos. ' +
                        'Ideal para crear backups o compartir información con tu contador.'
                      }
                      buttonLabel="Exportar Datos…"
                      onAction={() => setShowExportDialog(true)}
                    />
                  </div>
                </div>
              </TabsContent>
            )}
          </Tabs>
        </DialogContent>
      </Dialog>

      {showBulkActions && (
        <>
          <BulkImportDialog open={showImportDialog} onOpenChange={setShowImportDialog} />
          <BulkExportDialog open={showExportDialog} onOpenChange={setShowExportDialog} />
        </>
      )}

      <NativeAlert
        open={showUnsavedWarning}
        onOpenChange={setShowUnsavedWarning}
        title="¿Descartar cambios?"
        actions={
          <>
            <Button variant="destructive" onClick={confirmClose}>
              Descartar Cambios
            </Button>
            <Button variant="outline" onClick={cancelClose}>
              Continuar Editando
            </Button>
          </>
        }
      >
        <p>Tienes cambios sin guardar. Si cierras ahora, se perderán estos cambios.</p>
      </NativeAlert>
    </>
  );
};
