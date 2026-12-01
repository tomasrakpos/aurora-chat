import type { Locale } from '@/types/domain';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

const PERSIAN_ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Detects natural text direction of a block so mixed English & Persian messages
 * align properly regardless of the active UI chrome direction.
 */
export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  const trimmed = text.replace(/```[\s\S]*?```/g, '').trim();
  if (!trimmed) return 'ltr';
  const firstStrong = trimmed.slice(0, 120);
  return PERSIAN_ARABIC_REGEX.test(firstStrong) ? 'rtl' : 'ltr';
}

export function formatBytes(bytes: number, locale: Locale = 'en'): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  return locale === 'fa' ? `${mb} مگابایت` : `${mb} MB`;
}

export function formatNumber(value: number | null | undefined, locale: Locale = 'en'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(value);
}

export function formatCurrencyUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value === 0) return '$0.00';
  if (value < 0.01) return `$${value.toFixed(5)}`;
  return `$${value.toFixed(4)}`;
}

export function formatRelativeTime(iso: string | null | undefined, locale: Locale = 'en'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return locale === 'fa' ? 'هم‌اکنون' : 'Just now';
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return locale === 'fa' ? `${mins} دقیقه پیش` : `${mins}m ago`;
  }
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    return locale === 'fa' ? `${hrs} ساعت پیش` : `${hrs}h ago`;
  }
  return date.toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimestamp(iso: string | null | undefined, locale: Locale = 'en'): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function deriveConversationTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New conversation';
  return cleaned.length > 56 ? `${cleaned.slice(0, 56).trim()}…` : cleaned;
}
