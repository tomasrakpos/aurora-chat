import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptCredential,
  encryptCredential,
  maskApiKey,
} from '@/server/security/encryption';
import { validateExternalProviderUrl } from '@/server/security/ssrf';
import { sanitizeLogMeta } from '@/server/logging/logger';

describe('AES-256-GCM Credential Vault & Secret Redaction', () => {
  const TEST_KEY = 'a'.repeat(64);

  it('encrypts and decrypts API keys losslessly with unique IVs per call', () => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = TEST_KEY;
    const rawKey = 'sk-proj-superSecretEnterpriseKey987654321';

    const first = encryptCredential(rawKey);
    const second = encryptCredential(rawKey);

    expect(first.ciphertext).not.toContain(rawKey);
    expect(first.iv).not.toEqual(second.iv);
    expect(first.ciphertext).not.toEqual(second.ciphertext);

    expect(decryptCredential(first)).toBe(rawKey);
    expect(decryptCredential(second)).toBe(rawKey);
  });

  it('rejects tampered ciphertext via GCM authentication tag', () => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = TEST_KEY;
    const bundle = encryptCredential('sk-ant-api03-validkey123456');
    const tampered = {
      ...bundle,
      ciphertext: bundle.ciphertext.slice(0, -4) + 'AAAA',
    };
    expect(() => decryptCredential(tampered)).toThrow();
  });

  it('masks API keys safely without exposing middle characters', () => {
    expect(maskApiKey('sk-proj-1234567890abcdef')).toBe('sk-••••cdef');
    expect(maskApiKey('short')).toBe('sh••••');
  });

  it('redacts sensitive fields and bearer tokens from structured logs', () => {
    const raw = {
      provider: 'openai',
      apiKey: 'sk-live-secret999999999999999',
      headers: {
        Authorization: 'Bearer sk-live-secret999999999999999',
      },
      errorDetail: 'Upstream rejected token sk-live-secret999999999999999',
    };

    const sanitized = sanitizeLogMeta(raw) as Record<string, unknown>;
    const serialized = JSON.stringify(sanitized);

    expect(serialized).not.toContain('sk-live-secret999999999999999');
    expect(sanitized.apiKey).toBe('[REDACTED]');
  });
});

describe('SSRF Protection for Custom Provider Base URLs', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
  });

  it('allows valid HTTPS public AI provider endpoints', async () => {
    const u1 = await validateExternalProviderUrl('https://api.openai.com/v1');
    expect(u1.origin).toBe('https://api.openai.com');

    const u2 = await validateExternalProviderUrl('https://openrouter.ai/api/v1');
    expect(u2.origin).toBe('https://openrouter.ai');
  });

  it('blocks cloud metadata IPs, RFC1918 private ranges, and non-HTTP schemes', async () => {
    await expect(
      validateExternalProviderUrl('http://169.254.169.254/latest/meta-data', {
        allowLocalInDev: false,
      }),
    ).rejects.toThrow(/blocked/i);

    await expect(
      validateExternalProviderUrl('http://10.0.0.42:8080/v1', { allowLocalInDev: false }),
    ).rejects.toThrow(/blocked/i);

    await expect(
      validateExternalProviderUrl('http://192.168.1.50:11434', { allowLocalInDev: false }),
    ).rejects.toThrow(/blocked/i);

    await expect(
      validateExternalProviderUrl('http://172.20.0.5/v1', { allowLocalInDev: false }),
    ).rejects.toThrow(/blocked/i);

    await expect(validateExternalProviderUrl('file:///etc/passwd')).rejects.toThrow();
  });

  it('blocks embedded URL credentials', async () => {
    await expect(
      validateExternalProviderUrl('https://admin:secret@api.example.com/v1'),
    ).rejects.toThrow(/credentials/i);
  });

  it('blocks localhost in production while allowing Ollama localhost in development', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    const devOllama = await validateExternalProviderUrl('http://localhost:11434', {
      allowLocalInDev: true,
    });
    expect(devOllama.hostname).toBe('localhost');

    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    await expect(
      validateExternalProviderUrl('http://localhost:11434', { allowLocalInDev: true }),
    ).rejects.toThrow(/HTTPS/i);
  });
});
