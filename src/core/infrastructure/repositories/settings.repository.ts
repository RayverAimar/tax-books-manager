import { DatabaseService } from '../database/database.service';
import type { SettingsRepository as SettingsRepositoryContract } from '@/core/domain/repositories';
import { encryptSecret, decryptSecret, isEncrypted } from '@/shared/lib/crypto/secret-storage';

const API_KEY = 'peru_api_key';
const API_KEY_VERIFIED_AT = 'peru_api_key_verified_at';

// Dev-only (`pnpm tauri dev`): test key from the local development env file. Vite does not read it
// for production builds and `DEV` is false there, so the key never reaches the installer.
function devApiKey(): string | null {
  return import.meta.env.DEV ? import.meta.env.VITE_PERU_API_KEY?.trim() || null : null;
}

export class SettingsRepository implements SettingsRepositoryContract {
  private db: DatabaseService;

  constructor() {
    this.db = DatabaseService.getInstance();
  }

  async get(key: string): Promise<string | null> {
    const results = await this.db.select<{ value: string }>(`SELECT value FROM app_settings WHERE key = ?`, [key]);

    return results.length > 0 ? results[0].value : null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.db.execute(
      `INSERT OR REPLACE INTO app_settings (key, value, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)`,
      [key, value]
    );
  }

  async delete(key: string): Promise<void> {
    await this.db.execute(`DELETE FROM app_settings WHERE key = ?`, [key]);
    if (key === API_KEY) await this.clearApiKeyVerified();
  }

  async getAll(): Promise<Record<string, string>> {
    const results = await this.db.select<{ key: string; value: string }>(`SELECT key, value FROM app_settings`);

    const settings: Record<string, string> = {};
    for (const row of results) {
      settings[row.key] = row.value;
    }

    return settings;
  }

  // Returns the decrypted PeruAPI key. A legacy plaintext value (installs predating encryption) is
  // transparently re-saved encrypted. See `secret-storage.ts` for the threat model.
  async getApiKey(): Promise<string | null> {
    const stored = await this.get(API_KEY);
    if (!stored) return devApiKey();
    const plaintext = await decryptSecret(stored);
    if (!isEncrypted(stored) && plaintext) {
      const reEncrypted = await encryptSecret(plaintext);
      await this.set(API_KEY, reEncrypted);
    }
    return plaintext;
  }

  // Stored encrypted with AES-GCM. The KEK lives outside the .sqlite (see `secret-storage.ts`).
  async setApiKey(apiKey: string): Promise<void> {
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('API Key no puede estar vacía');
    }
    const encrypted = await encryptSecret(apiKey.trim());
    await this.set(API_KEY, encrypted);
    await this.clearApiKeyVerified();
  }

  async getApiKeyVerifiedAt(): Promise<string | null> {
    return this.get(API_KEY_VERIFIED_AT);
  }

  async markApiKeyVerified(at: Date = new Date()): Promise<string> {
    const iso = at.toISOString();
    await this.set(API_KEY_VERIFIED_AT, iso);
    return iso;
  }

  async clearApiKeyVerified(): Promise<void> {
    await this.db.execute(`DELETE FROM app_settings WHERE key = ?`, [API_KEY_VERIFIED_AT]);
  }
}
