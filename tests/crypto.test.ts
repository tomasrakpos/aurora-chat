import { describe, it, expect } from 'vitest';
import { encryptSecret, decryptSecret, secretFingerprint } from '@/lib/crypto';

describe('credential vault (AES-256-GCM)', () => {
  it('encrypts and round-trips a secret', () => {
    const plaintext = 'sk-test-1234567890abcdef';
    const encrypted = encryptSecret(plaintext);
    expect(encrypted.ciphertext).not.toContain(plaintext);
    expect(decryptSecret(encrypted)).toBe(plaintext);
  });

  it('produces different ciphertext for the same plaintext (random IV)', () => {
    const a = encryptSecret('same-input');
    const b = encryptSecret('same-input');
    expect(a.ciphertext).not.toBe(b.ciphertext);
    expect(a.iv).not.toBe(b.iv);
  });

  it('rejects tampered ciphertext (GCM auth tag)', () => {
    const encrypted = encryptSecret('sensitive-key-material');
    const tampered = {
      ...encrypted,
      ciphertext: Buffer.from('forged-forgery-forged-forg').toString('base64')
    };
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('rejects tampered auth tag', () => {
    const encrypted = encryptSecret('another-key');
    const tampered = { ...encrypted, authTag: Buffer.alloc(16, 1).toString('base64') };
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('rejects unsupported key versions', () => {
    const encrypted = encryptSecret('x');
    expect(() => decryptSecret({ ...encrypted, keyVersion: 99 })).toThrow(/version/i);
  });

  it('fingerprint is stable and non-reversible', () => {
    const fp = secretFingerprint('my-secret');
    expect(secretFingerprint('my-secret')).toBe(fp);
    expect(fp).toHaveLength(10);
    expect(fp).not.toContain('my-secret');
  });
});
