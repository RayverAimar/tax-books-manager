export interface SettingsRepository {
  get(key: string): Promise<string | null>;

  set(key: string, value: string): Promise<void>;

  delete(key: string): Promise<void>;

  getAll(): Promise<Record<string, string>>;

  getApiKey(): Promise<string | null>;

  /** Throws if the key is empty. */
  setApiKey(apiKey: string): Promise<void>;

  /** ISO timestamp of the last successful lookup, or null if never verified or the key changed since. */
  getApiKeyVerifiedAt(): Promise<string | null>;

  markApiKeyVerified(at?: Date): Promise<string>;

  /** Used when a later lookup fails with an auth error. */
  clearApiKeyVerified(): Promise<void>;
}
