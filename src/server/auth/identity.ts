/**
 * Server-side alias for the shared identity helpers (`src/lib/identity`), which are
 * portable and used by both the browser (direct Supabase Auth calls) and Node tests.
 */
export {
  IDENTITY_EMAIL_DOMAIN,
  IDENTITY_NAME_MAX_LENGTH,
  IDENTITY_NAME_MIN_LENGTH,
  identityEmail,
  identityKey,
  looksLikeEmail,
  normalizeIdentityName,
  resolveAuthEmail,
  sha256Hex,
  validateIdentityName,
  type IdentityNameResult,
  type ResolvedIdentity,
} from '@/lib/identity';
