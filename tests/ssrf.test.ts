import { describe, it, expect } from 'vitest';
import { validateBaseUrl, isPrivateIpv4 } from '@/lib/ssrf';

describe('SSRF base-url validation', () => {
  it('allows normal https endpoints and normalizes trailing slash', () => {
    const result = validateBaseUrl('https://api.openai.com/v1/');
    expect(result.ok).toBe(true);
    expect(result.normalized).toBe('https://api.openai.com/v1');
  });

  it('allows empty input (falls back to provider default)', () => {
    expect(validateBaseUrl('').ok).toBe(true);
    expect(validateBaseUrl(null).ok).toBe(true);
  });

  it('allows loopback http for local ollama', () => {
    expect(validateBaseUrl('http://localhost:11434/v1').ok).toBe(true);
    expect(validateBaseUrl('http://127.0.0.1:11434').ok).toBe(true);
  });

  it('blocks remote http', () => {
    const result = validateBaseUrl('http://api.example.com/v1');
    expect(result.ok).toBe(false);
  });

  it('blocks cloud metadata endpoints', () => {
    expect(validateBaseUrl('https://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(validateBaseUrl('http://169.254.169.254').ok).toBe(false);
    expect(validateBaseUrl('https://metadata.google.internal').ok).toBe(false);
  });

  it('blocks private ranges', () => {
    // Note: 127.x loopback is intentionally allowed for local Ollama endpoints.
    for (const host of ['10.0.0.5', '172.16.0.9', '172.31.255.255', '192.168.1.100', '100.64.0.1', '0.0.0.0', '192.0.0.55']) {
      expect(validateBaseUrl(`https://${host}/v1`).ok).toBe(false);
    }
  });

  it('blocks internal-style hostnames', () => {
    expect(validateBaseUrl('https://db.internal/v1').ok).toBe(false);
    expect(validateBaseUrl('https://printer.lan').ok).toBe(false);
    expect(validateBaseUrl('https://nas.local').ok).toBe(false);
  });

  it('blocks credentials embedded in URL', () => {
    expect(validateBaseUrl('https://user:pass@api.example.com/v1').ok).toBe(false);
  });

  it('blocks non-http(s) schemes', () => {
    expect(validateBaseUrl('ftp://example.com').ok).toBe(false);
    expect(validateBaseUrl('gopher://example.com').ok).toBe(false);
  });

  it('rejects garbage', () => {
    expect(validateBaseUrl('not-a-url').ok).toBe(false);
  });

  it('ipv4 detector identifies private space correctly', () => {
    expect(isPrivateIpv4('10.1.2.3')).toBe(true);
    expect(isPrivateIpv4('172.16.1.1')).toBe(true);
    expect(isPrivateIpv4('172.15.1.1')).toBe(false);
    expect(isPrivateIpv4('8.8.8.8')).toBe(false);
  });
});
