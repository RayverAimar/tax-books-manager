import { invoke } from '@tauri-apps/api/core';
import { CompanyValidation } from '@/core/domain/entities/company.entity';

export interface RucData {
  ruc: string;
  razon_social: string;
  estado: string;
  condicion: string;
  direccion: string;
  ubigeo?: string[];
  departamento?: string;
  provincia?: string;
  distrito?: string;
}

export interface DniData {
  dni: string;
  cliente: string;
  nombres?: string;
  apellido_paterno?: string;
  apellido_materno?: string;
}

export type ApiPeruFailure = 'invalid-key' | 'no-connection' | 'not-found' | 'service-error';

export type ApiKeyCheck = { ok: true } | { ok: false; reason: ApiPeruFailure };

/** RUC of SUNAT itself: it always exists, so a failed lookup means a service or key problem. */
export const SUNAT_RUC = '20131312955';

export const API_PERU_FAILURE_MESSAGES: Record<ApiPeruFailure, string> = {
  'invalid-key': 'La API Key no es válida. Revísala e inténtalo de nuevo.',
  'no-connection': 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.',
  'not-found': 'No se encontró el documento en SUNAT.',
  'service-error': 'El servicio de consulta no respondió. Inténtalo de nuevo más tarde.'
};

export class ApiPeruService {
  static async queryRuc(ruc: string, apiKey: string): Promise<RucData> {
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('API Key no configurada. Configure su API Key en Configuración.');
    }

    try {
      const data = await invoke<RucData>('query_ruc', { ruc, apiKey: apiKey.trim() });
      return data;
    } catch (error) {
      throw new Error(typeof error === 'string' ? error : 'Error al consultar RUC');
    }
  }

  static async queryDni(dni: string, apiKey: string): Promise<DniData> {
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('API Key no configurada. Configure su API Key en Configuración.');
    }

    try {
      const data = await invoke<DniData>('query_dni', { dni, apiKey: apiKey.trim() });
      return data;
    } catch (error) {
      throw new Error(typeof error === 'string' ? error : 'Error al consultar DNI');
    }
  }

  // Network is checked first: those messages carry the URL and, with it, the word "token".
  static classifyError(error: unknown): ApiPeruFailure {
    const message = error instanceof Error ? error.message : String(error);
    if (/error de red|network|timed? ?out|dns|connect|offline|failed to fetch/i.test(message)) return 'no-connection';
    if (/\b(401|403)\b|unauthori[sz]ed|no autorizad|api key|api_token|token/i.test(message)) return 'invalid-key';
    if (/no encontrado|not found|\b404\b/i.test(message)) return 'not-found';
    return 'service-error';
  }

  static async verifyApiKey(apiKey: string): Promise<ApiKeyCheck> {
    try {
      await ApiPeruService.queryRuc(SUNAT_RUC, apiKey);
      return { ok: true };
    } catch (error) {
      const reason = ApiPeruService.classifyError(error);
      return { ok: false, reason: reason === 'not-found' ? 'service-error' : reason };
    }
  }

  static isValidRuc(ruc: string): boolean {
    return CompanyValidation.isValidRuc(ruc);
  }

  static isValidDni(dni: string): boolean {
    return /^\d{8}$/.test(dni);
  }
}
