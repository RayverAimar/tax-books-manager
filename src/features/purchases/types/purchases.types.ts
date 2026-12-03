import type { SunatPurchaseFields, CalculatedFields } from '@/shared/types/sunat.types';
import type { SystemFields } from '@/shared/types/common.types';

export interface PurchaseInvoice extends SystemFields, SunatPurchaseFields, CalculatedFields {}
