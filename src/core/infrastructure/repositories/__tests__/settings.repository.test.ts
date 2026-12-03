import { describe, it, expect, beforeEach } from 'vitest';
import { SettingsRepository } from '../settings.repository';
import { initTestDb, mockHandler } from '@/test/helpers/repo';
import { getExecuteCalls } from '@/test/helpers/db';

describe('SettingsRepository', () => {
  let repo: SettingsRepository;

  beforeEach(async () => {
    await initTestDb();
    repo = new SettingsRepository();
  });

  it('get devuelve null cuando no hay valor', async () => {
    mockHandler(() => []);
    expect(await repo.get('foo')).toBeNull();
  });

  it('get devuelve el valor cuando existe', async () => {
    mockHandler(() => [{ value: 'abc' }]);
    expect(await repo.get('foo')).toBe('abc');
  });

  it('set ejecuta INSERT OR REPLACE', async () => {
    mockHandler(() => ({ rowsAffected: 1 }));
    await repo.set('key', 'value');
    const calls = getExecuteCalls();
    expect(calls.some((c) => /INSERT OR REPLACE/.test(c.sql))).toBe(true);
  });

  it('delete elimina por key', async () => {
    mockHandler(() => ({ rowsAffected: 1 }));
    await repo.delete('k');
    expect(getExecuteCalls().some((c) => /DELETE FROM app_settings/.test(c.sql))).toBe(true);
  });

  it('getAll mapea filas a objeto plano', async () => {
    mockHandler(() => [
      { key: 'a', value: '1' },
      { key: 'b', value: '2' }
    ]);
    expect(await repo.getAll()).toEqual({ a: '1', b: '2' });
  });

  it('getApiKey descifra el valor guardado por setApiKey (round-trip)', async () => {
    // In-memory DB stub: setApiKey stores ciphertext, getApiKey reads it back.
    let stored: string | null = null;
    mockHandler((sql, params) => {
      if (/INSERT OR REPLACE/.test(sql)) {
        stored = params[1] as string;
        return { rowsAffected: 1 };
      }
      if (/SELECT value FROM app_settings/.test(sql)) {
        return stored !== null ? [{ value: stored }] : [];
      }
      return [];
    });
    await repo.setApiKey('mySecretKey');
    expect(await repo.getApiKey()).toBe('mySecretKey');
  });

  it('setApiKey rechaza valores vacíos', async () => {
    await expect(repo.setApiKey('')).rejects.toThrow();
    await expect(repo.setApiKey('   ')).rejects.toThrow();
  });

  it('setApiKey cifra el valor antes de persistirlo (no plaintext en DB)', async () => {
    mockHandler(() => ({ rowsAffected: 1 }));
    await repo.setApiKey('  abc  ');
    const calls = getExecuteCalls();
    const setCall = calls.find((c) => /INSERT OR REPLACE/.test(c.sql));
    const persisted = setCall?.params[1] as string;
    expect(persisted).toMatch(/^enc:v1:/);
    expect(persisted).not.toContain('abc');
  });

  describe('verificación de la API Key', () => {
    const storeInMemory = () => {
      const rows = new Map<string, string>();
      mockHandler((sql, params) => {
        if (/INSERT OR REPLACE/.test(sql)) rows.set(params[0] as string, params[1] as string);
        else if (/DELETE FROM app_settings/.test(sql)) rows.delete(params[0] as string);
        else if (/SELECT value FROM app_settings/.test(sql)) {
          const value = rows.get(params[0] as string);
          return value === undefined ? [] : [{ value }];
        }
        return { rowsAffected: 1 };
      });
    };

    it('guarda y lee la fecha de la última verificación', async () => {
      storeInMemory();
      const at = await repo.markApiKeyVerified(new Date('2026-12-03T14:05:00Z'));
      expect(at).toBe('2026-12-03T14:05:00.000Z');
      expect(await repo.getApiKeyVerifiedAt()).toBe(at);
    });

    it('cambiar la clave borra la verificación', async () => {
      storeInMemory();
      await repo.setApiKey('one');
      await repo.markApiKeyVerified();
      await repo.setApiKey('two');
      expect(await repo.getApiKeyVerifiedAt()).toBeNull();
    });

    it('quitar la clave borra la verificación', async () => {
      storeInMemory();
      await repo.setApiKey('one');
      await repo.markApiKeyVerified();
      await repo.delete('peru_api_key');
      expect(await repo.getApiKeyVerifiedAt()).toBeNull();
    });

    it('clearApiKeyVerified la borra sin tocar la clave', async () => {
      storeInMemory();
      await repo.setApiKey('one');
      await repo.markApiKeyVerified();
      await repo.clearApiKeyVerified();
      expect(await repo.getApiKeyVerifiedAt()).toBeNull();
      expect(await repo.getApiKey()).toBe('one');
    });
  });
});
