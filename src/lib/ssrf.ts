/**
 * SSRF protection for user-supplied provider Base URLs.
 * Only public HTTPS endpoints are allowed. Plain HTTP is permitted solely
 * for loopback development endpoints (e.g. a local Ollama daemon).
 */

export interface UrlValidationResult {
  ok: boolean;
  normalized?: string;
  error?: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata',
  'kubernetes.default',
  'kubernetes.default.svc'
]);

const BLOCKED_SUFFIXES = ['.local', '.internal', '.lan', '.home.arpa'];

function ipv4Octets(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return nums;
}

export function isPrivateIpv4(host: string): boolean {
  const o = ipv4Octets(host);
  if (!o) return false;
  const [a, b] = o;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 192 && b === 0 && o[2] === 0) return true; // IETF protocol assignments
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (h === '::1' || h === '::') return true;
  if (h.startsWith('fc') || h.startsWith('fd')) return true; // unique local
  if (h.startsWith('fe80')) return true; // link local
  if (h.startsWith('::ffff:')) {
    const mapped = h.slice('::ffff:'.length);
    return isPrivateIpv4(mapped);
  }
  return false;
}

export function isLoopback(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'localhost' || isPrivateIpv4(h) && h.startsWith('127.') || h === '::1' || h === '[::1]';
}

export function validateBaseUrl(input: string | null | undefined): UrlValidationResult {
  if (!input || !input.trim()) return { ok: true, normalized: undefined };
  const raw = input.trim();

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: 'Base URL is not a valid URL' };
  }

  const host = url.hostname.toLowerCase();
  const loopback = isLoopback(host);

  if (url.protocol === 'http:') {
    if (!loopback) return { ok: false, error: 'HTTP endpoints are only allowed on localhost (e.g. local Ollama). Use HTTPS.' };
  } else if (url.protocol !== 'https:') {
    return { ok: false, error: 'Only https:// endpoints are allowed' };
  }

  if (url.username || url.password) {
    return { ok: false, error: 'Credentials in the Base URL are not allowed' };
  }

  if (!loopback) {
    if (BLOCKED_HOSTNAMES.has(host)) return { ok: false, error: 'This hostname is not allowed' };
    if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return { ok: false, error: 'Private network hostnames are not allowed' };
    if (isPrivateIpv4(host) || isPrivateIpv6(host)) return { ok: false, error: 'Private or reserved IP ranges are not allowed' };
  }

  // Normalize: strip hash & trailing slash
  url.hash = '';
  const normalized = url.toString().replace(/\/+$/, '');
  return { ok: true, normalized };
}
