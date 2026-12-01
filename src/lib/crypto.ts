/**
 * Server-side credential encryption.
 * AES-256-GCM with a 256-bit key stored in CREDENTIALS_ENCRYPTION_KEY (hex).
 * Keys never touch the browser; only ciphertext rows are stored in Postgres.
 */
import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
export const KEY_VERSION = 1;

export interface EncryptedSecret {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
  keyVersion: number;
}

function loadKey(): Buffer {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (!raw) throw new Error('CREDENTIALS_ENCRYPTION_KEY is not configured');
  const key = Buffer.from(raw, 'hex');
  if (key.length !== 32) {
    throw new Error('CREDENTIALS_ENCRYPTION_KEY must be 64 hex chars (32 bytes)');
  }
  return key;
}

export function encryptSecret(plaintext: string): EncryptedSecret {
  if (!plaintext) throw new Error('Cannot encrypt an empty secret');
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, loadKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    keyVersion: KEY_VERSION
  };
}

export function decryptSecret(secret: EncryptedSecret): string {
  if (secret.keyVersion !== KEY_VERSION) {
    throw new Error(`Unsupported credential key version: ${secret.keyVersion}`);
  }
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    loadKey(),
    Buffer.from(secret.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(secret.authTag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(secret.ciphertext, 'base64')),
    decipher.final()
  ]).toString('utf8');
}

/** Last-4 style fingerprint that is safe to show in the UI. */
export function secretFingerprint(plaintext: string): string {
  const digest = crypto.createHash('sha256').update(plaintext).digest('hex');
  return digest.slice(0, 10);
}
