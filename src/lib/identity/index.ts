/**
 * Shared identity helpers — must run in BOTH the browser and Node.
 *
 * The sign-in form asks for a name and a password only. Supabase Auth keys users by an
 * email address, so every name is mapped to a deterministic, opaque address:
 *
 *   "Aria Rad"  ->  u7c1f…@id.aurora-workspace.app
 *
 * The mapping is a plain SHA-256 of the normalized name (implemented here in portable TS
 * so the browser can reproduce it exactly), which means no name→email table exists and no
 * personal data leaks into the mailbox namespace.
 */

export const IDENTITY_NAME_MIN_LENGTH = 2;
export const IDENTITY_NAME_MAX_LENGTH = 40;
export const IDENTITY_EMAIL_DOMAIN = 'id.aurora-workspace.app';

const ALLOWED_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/* ------------------------------------------------------------------ SHA-256 (pure TS) */

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** SHA-256 of a UTF-8 string, lowercase hex. Deterministic across browser and Node. */
export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLength = bytes.length * 8;
  const blockCount = Math.ceil((bytes.length + 9) / 64);
  const buffer = new Uint8Array(blockCount * 64);
  buffer.set(bytes);
  buffer[bytes.length] = 0x80;

  const view = new DataView(buffer.buffer);
  view.setUint32(blockCount * 64 - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(blockCount * 64 - 4, bitLength >>> 0);

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const w = new Uint32Array(64);

  for (let block = 0; block < blockCount; block += 1) {
    const offset = block * 64;
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = hash as [number, number, number, number, number, number, number, number];

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0]! + a) >>> 0;
    hash[1] = (hash[1]! + b) >>> 0;
    hash[2] = (hash[2]! + c) >>> 0;
    hash[3] = (hash[3]! + d) >>> 0;
    hash[4] = (hash[4]! + e) >>> 0;
    hash[5] = (hash[5]! + f) >>> 0;
    hash[6] = (hash[6]! + g) >>> 0;
    hash[7] = (hash[7]! + h) >>> 0;
  }

  return hash.map((word) => word.toString(16).padStart(8, '0')).join('');
}

/* ------------------------------------------------------------------ identity mapping */

export function normalizeIdentityName(raw: string): string {
  return (typeof raw === 'string' ? raw : '')
    .normalize('NFKC')
    .replace(/[\u064A\u06CC]/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/[\u200C\u200D\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function identityKey(raw: string): string {
  return normalizeIdentityName(raw).toLowerCase();
}

export type IdentityNameResult =
  | { ok: true; name: string; key: string }
  | { ok: false; message: string };

export function validateIdentityName(raw: string): IdentityNameResult {
  const name = normalizeIdentityName(raw);

  if (name.length < IDENTITY_NAME_MIN_LENGTH) {
    return { ok: false, message: `Name must be at least ${IDENTITY_NAME_MIN_LENGTH} characters.` };
  }
  if (name.length > IDENTITY_NAME_MAX_LENGTH) {
    return { ok: false, message: `Name must be at most ${IDENTITY_NAME_MAX_LENGTH} characters.` };
  }
  if (!ALLOWED_NAME_PATTERN.test(name)) {
    return {
      ok: false,
      message: 'Name may contain letters, digits, spaces, dots, underscores and hyphens.',
    };
  }

  return { ok: true, name, key: name.toLowerCase() };
}

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((value ?? '').trim());
}

export function identityEmail(rawName: string): string {
  const digest = sha256Hex(`aurora:identity:v1:${identityKey(rawName)}`);
  return `u${digest.slice(0, 32)}@${IDENTITY_EMAIL_DOMAIN}`;
}

export type ResolvedIdentity =
  | { ok: true; email: string; isEmail: boolean; name: string | null }
  | { ok: false; message: string };

export function resolveAuthEmail(identifier: string): ResolvedIdentity {
  const trimmed = (identifier ?? '').trim();

  if (looksLikeEmail(trimmed)) {
    return { ok: true, email: trimmed.toLowerCase(), isEmail: true, name: null };
  }

  const validated = validateIdentityName(trimmed);
  if (!validated.ok) return { ok: false, message: validated.message };

  return { ok: true, email: identityEmail(validated.name), isEmail: false, name: validated.name };
}
