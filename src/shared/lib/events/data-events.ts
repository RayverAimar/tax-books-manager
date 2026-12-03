import { useEffect } from 'react';
import type { InvoiceType } from '@/shared/types/invoice.types';

export const DATA_EVENTS = {
  DATA_IMPORTED: 'tax-books:data-imported',

  DATA_DELETED: 'tax-books:data-deleted',

  DATA_UPDATED: 'tax-books:data-updated'
} as const;

export interface DataImportedDetail {
  type: InvoiceType;

  period: string;

  recordCount: number;

  source: 'single-file' | 'bulk-zip';
}

export interface DataDeletedDetail {
  type: InvoiceType;

  period: string;

  recordCount: number;
}

export interface DataUpdatedDetail {
  type: InvoiceType;

  period: string;

  recordCount: number;
}

export function emitDataImported(
  type: InvoiceType,
  period: string,
  recordCount: number,
  source: 'single-file' | 'bulk-zip'
): void {
  const detail: DataImportedDetail = {
    type,
    period,
    recordCount,
    source
  };

  window.dispatchEvent(new CustomEvent(DATA_EVENTS.DATA_IMPORTED, { detail }));
}

export function emitDataDeleted(type: InvoiceType, period: string, recordCount: number): void {
  const detail: DataDeletedDetail = {
    type,
    period,
    recordCount
  };

  window.dispatchEvent(new CustomEvent(DATA_EVENTS.DATA_DELETED, { detail }));
}

export function emitDataUpdated(type: InvoiceType, period: string, recordCount: number): void {
  const detail: DataUpdatedDetail = {
    type,
    period,
    recordCount
  };

  window.dispatchEvent(new CustomEvent(DATA_EVENTS.DATA_UPDATED, { detail }));
}

export function useDataChangeListener(
  callback: (event?: CustomEvent<DataImportedDetail | DataDeletedDetail | DataUpdatedDetail>) => void,
  deps: React.DependencyList = []
): void {
  useEffect(() => {
    const handleDataImported = (event: Event) => {
      callback(event as CustomEvent<DataImportedDetail>);
    };

    const handleDataDeleted = (event: Event) => {
      callback(event as CustomEvent<DataDeletedDetail>);
    };

    const handleDataUpdated = (event: Event) => {
      callback(event as CustomEvent<DataUpdatedDetail>);
    };

    window.addEventListener(DATA_EVENTS.DATA_IMPORTED, handleDataImported);
    window.addEventListener(DATA_EVENTS.DATA_DELETED, handleDataDeleted);
    window.addEventListener(DATA_EVENTS.DATA_UPDATED, handleDataUpdated);

    return () => {
      window.removeEventListener(DATA_EVENTS.DATA_IMPORTED, handleDataImported);
      window.removeEventListener(DATA_EVENTS.DATA_DELETED, handleDataDeleted);
      window.removeEventListener(DATA_EVENTS.DATA_UPDATED, handleDataUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useDataImportListener(
  callback: (event: CustomEvent<DataImportedDetail>) => void,
  deps: React.DependencyList = []
): void {
  useEffect(() => {
    const handleDataImported = (event: Event) => {
      callback(event as CustomEvent<DataImportedDetail>);
    };

    window.addEventListener(DATA_EVENTS.DATA_IMPORTED, handleDataImported);

    return () => {
      window.removeEventListener(DATA_EVENTS.DATA_IMPORTED, handleDataImported);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
