'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles, ArrowRight, ArrowLeft, Loader2, ShieldCheck, KeyRound, Landmark, Globe } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useLocale } from '@/components/locale-provider';

export function AuthShell({ mode }: { mode: 'login' | 'signup' }) {
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/chat';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Local sandbox/preview hosts can't reach Supabase, so local sign-in always
  // fails there. Offer a straight path to the hosted deployment instead.
  const [isLocalPreview, setIsLocalPreview] = useState(false);
  useEffect(() => {
    const h = window.location.hostname;
    setIsLocalPreview(h === 'localhost' || h === '127.0.0.1' || h.endsWith('.e2b.app') || h.endsWith('.vercel.run'));
  }, []);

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

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-4 py-2.5 text-sm outline-none transition-colors placeholder:text-ink-muted focus:border-[rgb(var(--gold)/0.55)] focus:bg-ink-elevated';

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.12fr_1fr] bg-ink-bg">
      {/* ————— Left · the formal panel ————— */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden">
        <Image
          src="/auth-aurora.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 55vw, 0px"
          className="object-cover object-center"
        />
        {/* legibility gradients */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#0B0E16]/80 via-[#0B0E16]/25 to-[#0B0E16]/85" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0B0E16]/55 via-transparent to-[#0B0E16]/35 rtl:bg-gradient-to-l" />

        {/* wordmark */}
        <div className="relative flex items-center gap-3.5 p-10 xl:p-14">
          <div className="brand-tile h-10 w-10 rounded-xl flex items-center justify-center">
            <Sparkles className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="leading-none">
            <div className="font-display font-semibold text-[22px] tracking-tight text-[#EDE9DD]">Aurora</div>
            <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.32em] text-[#C9A961]">Workspace</div>
          </div>
        </div>

        {/* headline + proof points */}
        <div className="relative p-10 xl:p-14 max-w-2xl">
          <span className="eyebrow" style={{ color: '#E4CB8D' }}>
            <span className="inline-block h-px w-8 bg-[#C9A961]/80" /> Enterprise AI, formally done
          </span>
          <h1 className="mt-5 font-display font-semibold text-[44px] xl:text-[56px] leading-[1.02] tracking-tight text-[#F2EEE3]">
            Every model.<br />Every agent.<br />
            <em className="gold-text not-italic font-medium">One workspace.</em>
          </h1>
          <p className="mt-6 text-[15px] leading-relaxed text-[#C7C4B6] max-w-md">
            Connect OpenAI, Anthropic, Gemini and any OpenAI-compatible endpoint —
            then run agents against real tasks, with credentials sealed at rest
            and every step auditable.
          </p>
          <div className="mt-9 space-y-3.5 text-[13px] text-[#B9B6A9]">
            {[
              { icon: KeyRound, text: 'AES-256-GCM credential vault — keys never reach the browser' },
              { icon: ShieldCheck, text: 'Row-level security on every table · full audit trail' },
              { icon: Landmark, text: 'Per-workspace isolation, built for regulated teams' }
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="h-6 w-6 rounded-md border border-[#C9A961]/35 bg-[#C9A961]/10 flex items-center justify-center shrink-0">
                  <Icon className="h-3.5 w-3.5 text-[#E4CB8D]" strokeWidth={1.75} />
                </span>
                <span className="leading-snug">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative p-10 xl:p-14 pt-0 text-[10px] uppercase tracking-[0.22em] text-[#8F8C7E]">
          Aurora Workspace · MMXXVI
        </div>
      </div>

      {/* ————— Right · the credentials desk ————— */}
      <div
        className="relative flex items-center justify-center p-6 sm:p-10 overflow-hidden"
        style={{
          background:
            'radial-gradient(700px 480px at 85% -10%, rgb(var(--gold) / 0.09), transparent 60%), radial-gradient(600px 500px at -15% 110%, rgb(var(--gold) / 0.07), transparent 60%)'
        }}
      >
        <div className="relative w-full max-w-md">
          {/* wordmark for small screens */}
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="brand-tile h-9 w-9 rounded-xl flex items-center justify-center">
              <Sparkles className="h-4.5 w-4.5" strokeWidth={1.75} />
            </div>
            <div className="leading-none">
              <span className="font-display font-semibold text-lg tracking-tight">Aurora</span>
              <span className="block mt-0.5 text-[8px] font-semibold uppercase tracking-[0.3em] text-ink-gold-strong">Workspace</span>
            </div>
          </div>

          <span className="eyebrow">{mode === 'login' ? 'The credentials desk' : 'Request membership'}</span>
          <h2 className="mt-3 font-display font-semibold text-[32px] leading-[1.08] tracking-tight">
            {mode === 'login' ? 'Welcome back.' : 'Create your account.'}
          </h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            {mode === 'login'
              ? 'Sign in to your workspace to continue where you left off.'
              : 'A personal workspace is created for you — free, private, no card required.'}
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="fullName" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-secondary">Full name</label>
                <input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ada Lovelace" autoComplete="name" className={inputClass} />
              </div>
            )}
            <div>
              <label htmlFor="email" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-secondary">Email</label>
              <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" className={inputClass} />
            </div>
            <div>
              <label htmlFor="password" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-secondary">Password</label>
              <input
                id="password" type="password" required minLength={6} value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className={inputClass}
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
              className="group w-full rounded-xl bg-ink-accent text-ink-accent-fg font-semibold py-3 text-sm tracking-wide transition-all hover:brightness-110 disabled:opacity-60 flex items-center justify-center gap-2 shadow-[0_1px_2px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.25)]"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                <>
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          {isLocalPreview && (
            <>
              <hr className="gold-rule my-6" />
              <a
                href="https://aurora-workspace-tomasrakpos.vercel.app"
                className="flex items-center justify-center gap-2 w-full rounded-xl border border-[rgb(var(--gold)/0.45)] bg-[rgb(var(--gold)/0.06)] text-ink-gold-strong text-sm font-semibold py-3 transition-all hover:bg-[rgb(var(--gold)/0.12)] hover:border-[rgb(var(--gold)/0.65)]"
              >
                <Globe className="h-4 w-4" strokeWidth={1.75} />
                Continue on the hosted site — no local signup needed
                <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.75} />
              </a>
              <p className="mt-2 text-center text-[10px] leading-relaxed text-ink-muted">
                Sign-in does not work on this local preview (it has no database access).<br />The same button is intentionally hidden on the live site.
              </p>
            </>
          )}

          <hr className="gold-rule my-6" />

          <p className="text-sm text-ink-secondary text-center">
            {mode === 'login' ? (
              <>New to Aurora? <Link href="/signup" className="inline-flex items-center gap-1 text-ink-text font-semibold hover:text-ink-gold-strong transition-colors underline underline-offset-4 decoration-[rgb(var(--gold)/0.4)]">Create an account</Link></>
            ) : (
              <>Already have an account? <Link href="/login" className="inline-flex items-center gap-1 text-ink-text font-semibold hover:text-ink-gold-strong transition-colors underline underline-offset-4 decoration-[rgb(var(--gold)/0.4)]">Sign in<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.75} /></Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
