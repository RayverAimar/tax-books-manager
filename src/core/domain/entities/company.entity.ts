import type { SystemFields } from '@/shared/types/common.types';

export interface Company extends SystemFields {
  ruc: string;
  businessName: string;
}

export interface CreateCompanyDto {
  ruc: string;
  businessName: string;
}

export class CompanyValidation {
  static isValidRuc(ruc: string): boolean {
    if (!/^\d{11}$/.test(ruc)) {
      return false;
    }

    const factors = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    let sum = 0;

    for (let i = 0; i < 10; i++) {
      sum += parseInt(ruc[i]) * factors[i];
    }

    // Official SUNAT algorithm: check = 11 - (sum % 11); 10 maps to 0 and 11 maps to 1
    let checkDigit = 11 - (sum % 11);
    if (checkDigit === 10) checkDigit = 0;
    else if (checkDigit === 11) checkDigit = 1;

    return checkDigit === parseInt(ruc[10]);
  }

  static isValidBusinessName(businessName: string): boolean {
    return businessName.trim().length >= 3 && businessName.trim().length <= 200;
  }
}
