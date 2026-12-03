import { InvoiceListPage } from '@/shared/components/common/templates/InvoiceListPage';
import { PurchaseInvoiceForm } from '@/shared/components/common/forms/PurchaseInvoiceForm';
import { transformPurchaseFormData } from '@/features/purchases/lib/purchases-transform';

export function Purchases() {
  return (
    <InvoiceListPage
      type="purchases"
      title="Registro de Compras"
      addButtonLabel="Agregar Compra"
      dialogTitle="Nuevo Comprobante de Compra"
      dialogDescription="Complete los datos del comprobante. Los campos marcados con * son obligatorios."
      FormComponent={PurchaseInvoiceForm}
      transformFormData={transformPurchaseFormData}
    />
  );
}
