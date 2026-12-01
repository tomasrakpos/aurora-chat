import net from 'node:net';
import dns from 'node:dns/promises';
import { AppError } from '@/server/errors/app-error';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a = 0, b = 0, c = 0] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local & AWS/GCP metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT / Alibaba metadata
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & Reserved
  return false;
}

function isPrivateOrReservedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0] ?? '';
  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
    return true;
  }
  if (ip.startsWith('2001:db8:')) return true; // Documentation
  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateOrReservedIpv4(ip);
  if (version === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

export interface ValidateUrlOptions {
  allowLocalInDev?: boolean;
  resolveDns?: boolean;
}

/**
 * Validates user-supplied provider Base URLs to prevent Server-Side Request Forgery (SSRF).
 */
export async function validateExternalProviderUrl(
  rawUrl: string,
  options: ValidateUrlOptions = {},
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Invalid Base URL format.', 400);
  }

  if (parsed.username || parsed.password) {
    throw new AppError('SSRF_BLOCKED', 'Embedded URL credentials are not permitted.', 400);
  }

  const allowLocal =
    (options.allowLocalInDev ?? process.env.ALLOW_LOCAL_AI_ENDPOINTS === 'true') &&
    process.env.NODE_ENV !== 'production';

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AppError('SSRF_BLOCKED', 'Only HTTPS (or HTTP where permitted) URLs are allowed.', 400);
  }

  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new AppError(
      'SSRF_BLOCKED',
      'Custom provider Base URLs must use HTTPS in production.',
      400,
    );
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname) {
    throw new AppError('VALIDATION_ERROR', 'URL hostname is required.', 400);
  }

  if (!allowLocal) {
    if (
      BLOCKED_HOSTNAMES.has(hostname) ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.localhost')
    ) {
      throw new AppError(
        'SSRF_BLOCKED',
        `Hostname "${hostname}" is blocked by SSRF security policy.`,
        400,
      );
    }

    if (net.isIP(hostname) && isBlockedIpAddress(hostname)) {
      throw new AppError(
        'SSRF_BLOCKED',
        'Private, loopback, link-local, and metadata IP addresses are blocked.',
        400,
      );
    }

    if (options.resolveDns && !net.isIP(hostname)) {
      try {
        const records = await dns.lookup(hostname, { all: true });
        for (const rec of records) {
          if (isBlockedIpAddress(rec.address)) {
            throw new AppError(
              'SSRF_BLOCKED',
              `DNS resolution for "${hostname}" points to a restricted internal IP.`,
              400,
            );
          }
        }
      } catch (err) {
        if (err instanceof AppError) throw err;
        // DNS resolution failure will surface cleanly during the outbound fetch
      }
    }
  }

  return parsed;
}
