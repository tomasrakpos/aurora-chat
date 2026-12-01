'use client';

import React, { useState } from 'react';
import { Globe, KeyRound, Layers, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { AuroraMark } from '@/components/brand/AuroraMark';
import { useI18n } from '@/i18n';
import { useTheme } from '@/components/ui/ThemeProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { apiFetch, setLocalAuthToken } from '@/lib/api-client';
import { withTimeout } from '@/lib/async';
import { normalizeIdentityName, resolveAuthEmail, validateIdentityName } from '@/lib/identity';

const MIN_PASSWORD_LENGTH = 6;
const AUTH_TIMEOUT_MS = 20_000;

/** Translates Supabase Auth / transport errors into calm, actionable copy. */
function describeAuthError(
  message: string,
  t: ReturnType<typeof useI18n>['t'],
  mode: 'signin' | 'signup',
): string {
  const raw = (message || '').toLowerCase();

  if (raw.includes('invalid login credentials')) return t.auth.invalidCredentials;
  if (raw.includes('already registered') || raw.includes('already been registered')) {
    return t.auth.nameTaken;
  }
  if (raw.includes('rate limit') || raw.includes('too many')) return t.auth.rateLimited;
  if (raw.includes('timed out') || raw.includes('timeout') || raw.includes('failed to fetch')) {
    return t.auth.networkError;
  }
  if (raw.includes('email not confirmed')) return t.auth.emailConfirmationRequired;
  return mode === 'signup' ? t.auth.signUpFailed : t.auth.authFailed;
}

export function AuthView({
  backendMode,
  onAuthenticated,
}: {
  backendMode: 'supabase' | 'local_sandbox';
  onAuthenticated: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSupabaseAuth = async (trimmedName: string) => {
    const sb = getSupabaseBrowserClient();
    if (!sb) throw new Error(t.auth.authUnavailable);

    const identity = resolveAuthEmail(trimmedName);
    if (!identity.ok) throw new Error(identity.message);

    // Literal emails keep working for accounts created before the name-based form.
    const email = identity.email;
    const displayName = identity.isEmail
      ? normalizeIdentityName(trimmedName.split('@')[0] ?? '') || 'User'
      : (identity.name ?? trimmedName);

    if (mode === 'signup') {
      if (identity.isEmail) throw new Error(t.auth.signUpNeedsName);

      const { data, error: signUpError } = await withTimeout(
        sb.auth.signUp({
          email,
          password,
          options: { data: { username: displayName, full_name: displayName, locale } },
        }),
        AUTH_TIMEOUT_MS,
        t.auth.networkError,
      );

      if (signUpError) throw new Error(describeAuthError(signUpError.message, t, mode));
      if (data.session) return;

      // Email confirmation off (default here): sign straight in.
      const { error: signInError } = await withTimeout(
        sb.auth.signInWithPassword({ email, password }),
        AUTH_TIMEOUT_MS,
        t.auth.networkError,
      );
      if (signInError) throw new Error(t.auth.emailConfirmationRequired);
      return;
    }

    const { error: signInError } = await withTimeout(
      sb.auth.signInWithPassword({ email, password }),
      AUTH_TIMEOUT_MS,
      t.auth.networkError,
    );
    if (signInError) throw new Error(describeAuthError(signInError.message, t, mode));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const validated = validateIdentityName(trimmedName);

    if (!trimmedName) {
      setError(t.auth.nameRequired);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t.auth.passwordTooShort);
      return;
    }
    if (backendMode === 'supabase' && !trimmedName.includes('@') && !validated.ok) {
      setError(validated.message);
      return;
    }

    setLoading(true);

    try {
      if (backendMode === 'supabase') {
        await runSupabaseAuth(trimmedName);
        onAuthenticated();
        return;
      }

      // Offline / firewalled dev container fallback
      const res = await withTimeout(
        apiFetch<{ token: string }>('/api/auth/local', {
          method: 'POST',
          body: JSON.stringify({ action: mode, name: trimmedName, password }),
        }),
        AUTH_TIMEOUT_MS,
        t.auth.networkError,
      );
      setLocalAuthToken(res.token);
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.authFailed);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-canvas text-fg">
      {/* Left / Start Architectural Panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between border-x-0 border-e border-border bg-sidebar p-12">
        <div className="flex items-center gap-3">
          <AuroraMark size={34} />
          <div>
            <div className="text-base font-semibold tracking-tight">{t.app.name}</div>
            <div className="text-xs text-fg-muted">{t.app.subtitle}</div>
          </div>
        </div>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-fg-muted">
              ENTERPRISE AI ORCHESTRATION
            </p>
            <h1 className="text-3xl font-semibold tracking-tight leading-snug text-fg">
              {t.app.tagline}
            </h1>
          </div>

          <div className="space-y-4 border-t border-border pt-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-secondary">
                <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xs font-medium text-fg">Universal Provider Routing</div>
                <p className="text-xs text-fg-secondary mt-0.5 leading-relaxed">
                  Connect OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Mistral, Together, Ollama, or custom HTTP endpoints.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-secondary">
                <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xs font-medium text-fg">Autonomous Agent Execution</div>
                <p className="text-xs text-fg-secondary mt-0.5 leading-relaxed">
                  Build specialized agents with tool bindings, document extraction, memory policies, and live multi-stage execution tracking.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-secondary">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xs font-medium text-fg">Zero-Plaintext Security</div>
                <p className="text-xs text-fg-secondary mt-0.5 leading-relaxed">
                  {t.auth.securityNote}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-fg-muted flex items-center justify-between">
          <span>Aurora Workspace Architecture</span>
          <span>RLS · AES-256-GCM · SSRF Guard</span>
        </div>
      </div>

      {/* Right / Credentials Panel */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <AuroraMark size={30} />
            <span className="text-sm font-semibold">{t.app.name}</span>
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === 'en' ? 'fa' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg-secondary hover:text-fg hover:bg-elevated transition-colors"
            >
              <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{locale === 'en' ? 'فارسی' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-fg-secondary hover:text-fg hover:bg-elevated transition-colors"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-sm py-8">
          {backendMode === 'local_sandbox' && (
            <div className="mb-5 rounded-lg border border-border-strong bg-elevated px-3.5 py-2.5 text-[11px] text-fg-secondary leading-relaxed">
              {t.auth.sandboxBanner}
            </div>
          )}

          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight text-fg">
              {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
            </h2>
            <p className="mt-1.5 text-xs text-fg-secondary">{t.auth.nameHint}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="aurora-auth-name" className="block text-xs font-medium text-fg-secondary mb-1.5">
                {t.auth.nameLabel}
              </label>
              <input
                id="aurora-auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.auth.namePlaceholder}
                required
                minLength={2}
                maxLength={40}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                dir="auto"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-border-strong focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="aurora-auth-password" className="block text-xs font-medium text-fg-secondary mb-1.5">
                {t.auth.passwordLabel}
              </label>
              <input
                id="aurora-auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                required
                minLength={MIN_PASSWORD_LENGTH}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                dir="ltr"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-border-strong focus:outline-none transition-colors"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-border-strong bg-elevated px-3 py-2 text-xs text-fg"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>
                {loading
                  ? mode === 'signin'
                    ? t.auth.signingIn
                    : t.auth.signingUp
                  : mode === 'signin'
                    ? t.auth.signInBtn
                    : t.auth.signUpBtn}
              </span>
            </button>
          </form>

          <div className="mt-6 border-t border-border pt-4 text-center text-xs text-fg-secondary">
            <span>{mode === 'signin' ? t.auth.noAccount : t.auth.hasAccount} </span>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
              }}
              className="font-medium text-fg underline underline-offset-4 hover:opacity-80"
            >
              {mode === 'signin' ? t.auth.switchToSignUp : t.auth.switchToSignIn}
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] text-fg-muted max-w-md mx-auto">
          {t.auth.securityNote}
        </p>
      </div>
    </div>
  );
}
