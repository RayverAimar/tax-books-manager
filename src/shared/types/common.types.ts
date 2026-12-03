export type SupportedDataType = 'string' | 'integer' | 'float' | 'date';

export interface SystemFields {
  id: number;

  createdAt?: Date;

  updatedAt?: Date;
}
