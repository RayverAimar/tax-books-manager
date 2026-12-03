import { load, type Store } from '@tauri-apps/plugin-store';

/*
 * Encryption of secrets (e.g. the PeruAPI key) with AES-GCM 256 and a random 12-byte IV per secret.
 * The KEK (256 random bits, generated on first use) lives in `secrets.store` via
 * `@tauri-apps/plugin-store`, separate from the .sqlite, so a leaked DB backup does not expose secrets.
 *
 * Not mitigated: an attacker with full disk access can read the KEK file, and one controlling the
 * running process can read it from memory. Covering the first would need an OS secret store
 * (Keychain / Credential Manager, or `tauri-plugin-stronghold` plus a user passphrase).
 *
 * Persisted format: "enc:v1:" + base64(iv) + ":" + base64(ciphertext). The prefix tells encrypted
 * values from legacy plaintext ones, which are migrated on first access.
 */

const KEK_STORE_FILE = 'secrets.store';
const KEK_KEY = 'kek_v1_b64';
const ENC_PREFIX = 'enc:v1:';

let cachedKey: CryptoKey | null = null;
let storePromise: Promise<Store> | null = null;

function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load(KEK_STORE_FILE, { autoSave: true, defaults: {} });
  }
  return storePromise;
}

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function getOrCreateKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;

  const store = await getStore();
  let kekB64 = await store.get<string>(KEK_KEY);

  if (!kekB64) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    kekB64 = bytesToB64(raw);
    await store.set(KEK_KEY, kekB64);
  }

  const keyBytes = b64ToBytes(kekB64);
  cachedKey = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) as ArrayBuffer,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
  return cachedKey;
}

export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ptBytes = new TextEncoder().encode(plaintext);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ptBytes as BufferSource);
  return `${ENC_PREFIX}${bytesToB64(iv)}:${bytesToB64(new Uint8Array(ct))}`;
}

export async function decryptSecret(blob: string): Promise<string> {
  if (!blob.startsWith(ENC_PREFIX)) {
    // Legacy plaintext (pre-migration DB): returned as-is so the caller re-encrypts and persists it.
    return blob;
  }
  const parts = blob.split(':');
  if (parts.length !== 4 || parts[0] !== 'enc' || parts[1] !== 'v1') {
    throw new Error('Secreto cifrado con formato inválido');
  }
  const ivB64 = parts[2];
  const ctB64 = parts[3];
  const key = await getOrCreateKey();
  const ivBytes = b64ToBytes(ivB64);
  const ctBytes = b64ToBytes(ctB64);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as BufferSource },
    key,
    ctBytes as BufferSource
  );
  return new TextDecoder().decode(pt);
}

export function isEncrypted(blob: string): boolean {
  return blob.startsWith(ENC_PREFIX);
}
