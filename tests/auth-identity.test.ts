import { describe, expect, it } from 'vitest';
import {
  IDENTITY_EMAIL_DOMAIN,
  identityEmail,
  identityKey,
  looksLikeEmail,
  normalizeIdentityName,
  resolveAuthEmail,
  validateIdentityName,
} from '@/server/auth/identity';

describe('Name + password identity layer', () => {
  it('normalizes spacing, casing and Persian letter variants to one identity', () => {
    expect(normalizeIdentityName('  Aria   Rad  ')).toBe('Aria Rad');
    expect(identityKey('  ARIA   rad ')).toBe('aria rad');
    // Arabic/Persian look-alikes collapse so "علي" and "علی" are the same account
    expect(identityKey('علي رضايي')).toBe(identityKey('علی رضایی'));
    expect(identityKey('علی رضایی')).toBe('علی رضایی');
  });

  it('derives a deterministic, opaque, non-reversible internal address', () => {
    const first = identityEmail('Aria Rad');
    const second = identityEmail('aria   rad');

    expect(first).toBe(second);
    expect(first).toMatch(/^u[0-9a-f]{32}@id\.aurora-workspace\.app$/);
    expect(first).toContain(`@${IDENTITY_EMAIL_DOMAIN}`);
    expect(first).not.toContain('aria');
    expect(identityEmail('Aria Radz')).not.toBe(first);
    expect(identityEmail('آریا راد')).toMatch(/^u[0-9a-f]{32}@/);
    expect(identityEmail('آریا راد')).toBe(identityEmail('آریا  راد '));
  });

  it('validates names without leaking weak identifiers through', () => {
    expect(validateIdentityName('Aria').ok).toBe(true);
    expect(validateIdentityName('آریا راد').ok).toBe(true);
    expect(validateIdentityName('team_01').ok).toBe(true);
    expect(validateIdentityName('a').ok).toBe(false);
    expect(validateIdentityName('   ').ok).toBe(false);
    expect(validateIdentityName('x'.repeat(41)).ok).toBe(false);
    expect(validateIdentityName('<script>alert(1)</script>').ok).toBe(false);
    expect(validateIdentityName('sara@corp.com').ok).toBe(false);
    expect(validateIdentityName('-leading').ok).toBe(false);
  });

  it('resolves identifiers to the auth address Supabase expects', () => {
    const byName = resolveAuthEmail('Aria Rad');
    expect(byName.ok && byName.isEmail).toBe(false);
    expect(byName.ok && byName.email).toBe(identityEmail('Aria Rad'));
    expect(byName.ok && byName.name).toBe('Aria Rad');

    const byEmail = resolveAuthEmail('  Legacy.User@Example.com ');
    expect(byEmail.ok && byEmail.isEmail).toBe(true);
    expect(byEmail.ok && byEmail.email).toBe('legacy.user@example.com');

    expect(resolveAuthEmail('a').ok).toBe(false);
    expect(resolveAuthEmail('').ok).toBe(false);
  });

  it('distinguishes literal emails from human names', () => {
    expect(looksLikeEmail('name@company.com')).toBe(true);
    expect(looksLikeEmail('Aria Rad')).toBe(false);
    expect(looksLikeEmail('aria.rad@corp')).toBe(false);
  });
});
