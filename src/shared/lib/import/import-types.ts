export interface ImportResult<T> {
  success: boolean;
  data: T[];
  errors: string[];
  warnings: string[];
}

export interface ImportOptions {
  delimiter?: string;
  requiredColumns?: string[];
  dateColumns?: string[];
  numberColumns?: string[];
  skipEmptyRows?: boolean;
}
