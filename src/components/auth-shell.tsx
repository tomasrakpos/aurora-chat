'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles, ArrowRight, Loader2, ShieldCheck, Zap, Boxes } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useLocale } from '@/components/locale-provider';

export function AuthShell({ mode }: { mode: 'login' | 'signup' }) {
  const { locale } = useLocale();
  const isFa = locale === 'fa';
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/chat';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() || undefined, locale } }
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          // Email-confirmation projects: only sign in after confirmation. Otherwise
          // establish the session explicitly so the redirect below works.
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password
          });
          if (signInError) throw signInError;
        }
        router.push(next);
        router.refresh();
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (signInError) throw signInError;
        router.push(next);
        router.refresh();
      }
    } catch (err) {
      const msg = (err as Error).message || 'Authentication failed';
      setError(msg === 'Invalid login credentials' ? 'Invalid email or password' : msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-ink-bg">
      {/* Left — brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 xl:p-16 border-e border-ink-border overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(900px 500px at 20% 15%, rgba(255,255,255,0.055), transparent 60%), radial-gradient(700px 500px at 80% 85%, rgba(255,255,255,0.04), transparent 60%)'
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-ink-text flex items-center justify-center">
            <Sparkles className="h-4.5 w-4.5 text-ink-bg" strokeWidth={1.75} />
          </div>
          <div className="leading-tight">
            <div className="font-semibold tracking-tight text-lg">Aurora <span className="text-ink-secondary font-normal">Workspace</span></div>
          </div>
        </div>

        <div className="relative max-w-xl">
          <h1 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.08]">
            Every model.<br />Every agent.<br />One workspace.
          </h1>
          <p className="mt-6 text-ink-secondary text-lg leading-relaxed">
            Connect OpenAI, Anthropic, Gemini and any OpenAI-compatible endpoint.
            Build agents that execute real tasks — with encrypted credentials,
            full auditability and enterprise-grade isolation.
          </p>
          <div className="mt-10 space-y-4 text-sm text-ink-secondary">
            {[
              { icon: ShieldCheck, text: 'API keys encrypted at rest (AES-256-GCM), never exposed to the browser' },
              { icon: Zap, text: 'True streaming with provider-native adapters, retries and cancellation' },
              { icon: Boxes, text: 'Workspaces, agents, tools and usage analytics — isolated per member' }
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="mt-0.5 h-7 w-7 rounded-lg border border-ink-border bg-ink-surface flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-ink-text" strokeWidth={1.5} />
                </div>
                <span className="leading-snug">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-ink-muted">
          Aurora Workspace · Enterprise AI infrastructure
        </div>
      </div>

      {/* Right — form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="h-9 w-9 rounded-xl bg-ink-text flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-ink-bg" strokeWidth={1.75} />
            </div>
            <div className="font-semibold tracking-tight text-lg">Aurora <span className="text-ink-secondary font-normal">Workspace</span></div>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            {mode === 'login'
              ? 'Sign in to your workspace to continue.'
              : 'Start with a personal workspace — free, no credit card.'}
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="fullName" className="text-xs font-medium text-ink-secondary">Full name</label>
                <input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  className="mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-4 py-2.5 text-sm outline-none transition-colors focus:border-ink-muted placeholder:text-ink-muted"
                />
              </div>
            )}
            <div>
              <label htmlFor="email" className="text-xs font-medium text-ink-secondary">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                className="mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-4 py-2.5 text-sm outline-none transition-colors focus:border-ink-muted placeholder:text-ink-muted"
              />
            </div>
            <div>
              <label htmlFor="password" className="text-xs font-medium text-ink-secondary">Password</label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-4 py-2.5 text-sm outline-none transition-colors focus:border-ink-muted placeholder:text-ink-muted"
              />
              {mode === 'signup' && <p className="mt-1.5 text-[11px] text-ink-muted">Minimum 6 characters.</p>}
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-ink-danger/30 bg-ink-danger/10 px-4 py-2.5 text-sm text-ink-danger">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-ink-accent text-ink-accent-fg font-medium py-2.5 text-sm transition-opacity hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                <>
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-sm text-ink-secondary text-center">
            {mode === 'login' ? (
              <>No account yet? <Link href="/signup" className="text-ink-text font-medium hover:underline underline-offset-4">Sign up</Link></>
            ) : (
              <>Already have an account? <Link href="/login" className="text-ink-text font-medium hover:underline underline-offset-4">Sign in</Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
