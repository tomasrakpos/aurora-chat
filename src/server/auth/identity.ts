import crypto from 'node:crypto';

/**
 * Aurora identity layer.
 *
 * The product form asks for a single human-friendly name plus a password — no email.
 * Supabase Auth still keys users by an email address, so every name is mapped to a
 * deterministic, opaque, non-reversible address on a reserved internal domain:
 *
 *   "Aria Rad"  ->  u7c1f...@id.aurora-workspace.app
 *
 * Because the mapping is a pure SHA-256 of the normalized name, signing in reproduces
 * the exact same address without ever storing a name→email table, and no user data
 * leaks into the mailbox namespace. Literal email addresses are still accepted as an
 * identifier so accounts created before this scheme keep working.
 */

export const IDENTITY_NAME_MIN_LENGTH = 2;
export const IDENTITY_NAME_MAX_LENGTH = 40;
export const IDENTITY_EMAIL_DOMAIN = 'id.aurora-workspace.app';

/** Unicode-aware: letters of any script (Latin, Persian, …), digits, space, `. _ -`. */
const ALLOWED_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/**
 * Canonical display name: NFKC-normalized, internal whitespace collapsed, trimmed.
 * Persian variants of the same letter (ي/ی, ك/ک) collapse to a single form.
 */
export function normalizeIdentityName(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u064A\u06CC]/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/[\u200C\u200D\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Case-insensitive lookup key — the value users actually "own". */
export function identityKey(raw: string): string {
  return normalizeIdentityName(raw).toLowerCase();
}

export type IdentityNameResult =
  | { ok: true; name: string; key: string }
  | { ok: false; message: string };

export function validateIdentityName(raw: string): IdentityNameResult {
  const name = normalizeIdentityName(typeof raw === 'string' ? raw : '');

  if (name.length < IDENTITY_NAME_MIN_LENGTH) {
    return {
      ok: false,
      message: `Name must be at least ${IDENTITY_NAME_MIN_LENGTH} characters.`,
    };
  }
  if (name.length > IDENTITY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `Name must be at most ${IDENTITY_NAME_MAX_LENGTH} characters.`,
    };
  }
  if (!ALLOWED_NAME_PATTERN.test(name)) {
    return {
      ok: false,
      message: 'Name may contain letters, digits, spaces, dots, underscores and hyphens.',
    };
  }

  return { ok: true, name, key: name.toLowerCase() };
}

/** True when the identifier is a literal email address (legacy account). */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/**
 * Deterministic Supabase Auth address for a name.
 * 32 hex chars (128 bits) keeps collisions computationally irrelevant.
 */
export function identityEmail(rawName: string): string {
  const key = identityKey(rawName);
  const digest = crypto.createHash('sha256').update(`aurora:identity:v1:${key}`, 'utf8').digest('hex');
  return `u${digest.slice(0, 32)}@${IDENTITY_EMAIL_DOMAIN}`;
}

/**
 * Resolves the identifier a user typed into the email Supabase Auth expects.
 * Literal emails pass through untouched (trimmed + lowercased); names are hashed.
 */
export function resolveAuthEmail(
  identifier: string,
): { ok: true; email: string; isEmail: boolean; name: string | null } | { ok: false; message: string } {
  const trimmed = (identifier ?? '').trim();

  if (looksLikeEmail(trimmed)) {
    return { ok: true, email: trimmed.toLowerCase(), isEmail: true, name: null };
  }

  const validated = validateIdentityName(trimmed);
  if (!validated.ok) return { ok: false, message: validated.message };

  return {
    ok: true,
    email: identityEmail(validated.name),
    isEmail: false,
    name: validated.name,
  };
}
