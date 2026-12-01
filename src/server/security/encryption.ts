import crypto from 'node:crypto';
import { AppError } from '@/server/errors/app-error';

export interface EncryptedSecretEnvelope {
  ciphertext: string;
  iv: string;
  auth_tag: string;
  key_version: number;
  key_hint: string;
}

export class DecryptionKeyMismatchError extends Error {
  constructor() {
    super('Stored credential could not be authenticated with the current server encryption key.');
    this.name = 'DecryptionKeyMismatchError';
  }
}

function resolveEncryptionKey(): Buffer {
  const raw =
    process.env.CREDENTIALS_ENCRYPTION_KEY ||
    (process.env.NODE_ENV !== 'production'
      ? 'aurora-dev-fallback-encryption-key-do-not-use-in-prod-32b'
      : '');

  if (!raw || raw.trim().length < 16) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Server encryption key (CREDENTIALS_ENCRYPTION_KEY) is not configured.',
      500,
    );
  }

  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

export function maskApiKey(secret: string): string {
  const clean = secret.trim();
  if (!clean) return '';
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}••••`;
  }
  const prefix = clean.slice(0, Math.min(4, clean.indexOf('-') > 0 ? clean.indexOf('-') + 1 : 3));
  const suffix = clean.slice(-4);
  return `${prefix}••••${suffix}`;
}

export function encryptCredential(plaintext: string, keyVersion = 1): EncryptedSecretEnvelope {
  const normalized = plaintext.trim();
  if (!normalized) {
    throw new AppError('VALIDATION_ERROR', 'Credential value cannot be empty.', 400);
  }
  const key = resolveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    auth_tag: authTag.toString('base64'),
    key_version: keyVersion,
    key_hint: maskApiKey(normalized),
  };
}

export function decryptCredential(envelope: {
  ciphertext: string;
  iv: string;
  auth_tag: string;
}): string {
  const key = resolveEncryptionKey();
  try {
    const iv = Buffer.from(envelope.iv, 'base64');
    const authTag = Buffer.from(envelope.auth_tag, 'base64');
    const encrypted = Buffer.from(envelope.ciphertext, 'base64');
    if (iv.length !== 12 || authTag.length !== 16) {
      throw new DecryptionKeyMismatchError();
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    if (err instanceof DecryptionKeyMismatchError) throw err;
    throw new DecryptionKeyMismatchError();
  }
}
