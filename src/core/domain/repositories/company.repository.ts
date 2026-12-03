import type { Company, CreateCompanyDto } from '../entities/company.entity';

export interface CompanyRepository {
  create(dto: CreateCompanyDto): Promise<Company>;

  /** Throws if the company does not exist. */
  getById(id: number): Promise<Company>;

  getAll(): Promise<Company[]>;

  update(id: number, businessName: string): Promise<Company>;

  hasAnyCompany(): Promise<boolean>;
}
