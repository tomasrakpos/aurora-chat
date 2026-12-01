import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { identityEmail, sha256Hex } from '@/lib/identity';
import { identityEmail as serverIdentityEmail } from '@/server/auth/identity';

describe('Portable SHA-256 used for name → account address mapping', () => {
  it('matches the published NIST vectors', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('agrees with Node crypto for UTF-8 and multi-block input', () => {
    const samples = [
      'Aria Rad',
      'آریا راد',
      'x'.repeat(55),
      'y'.repeat(56),
      'z'.repeat(1000),
      'aurora:identity:v1:aria rad',
      '🙂 emoji and ﷺ marks',
    ];
    for (const sample of samples) {
      expect(sha256Hex(sample)).toBe(crypto.createHash('sha256').update(sample, 'utf8').digest('hex'));
    }
  });

  it('keeps browser and server identity mapping identical', () => {
    for (const name of ['Aria Rad', 'آریا راد', 'team_01']) {
      expect(identityEmail(name)).toBe(serverIdentityEmail(name));
      expect(identityEmail(name)).toMatch(/^u[0-9a-f]{32}@id\.aurora-workspace\.app$/);
    }
  });
});
