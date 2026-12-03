import type { SunatSalesFields, CalculatedFields } from '@/shared/types/sunat.types';
import type { SystemFields } from '@/shared/types/common.types';

export interface SalesInvoice extends SystemFields, SunatSalesFields, CalculatedFields {}
