'use client';
import { useEffect, useState } from 'react';
import { Settings, Loader2, Check, Moon, Sun, Languages, LogOut, Keyboard } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';
import { createClient } from '@/lib/supabase/client';

interface ProviderOption {
  id: string;
  name: string;
  is_enabled: boolean;
  default_model: string | null;
  models: Array<{ model_id: string; is_enabled?: boolean }>;
}

export default function SettingsPage() {
  const { messages: t, locale, setLocale } = useLocale();
  const toast = useToast();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [defaultProviderId, setDefaultProviderId] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [providers, setProviders] = useState<ProviderOption[]>([]);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      setEmail(user?.email ?? '');
      const [settingsRes, profileRes, providersRes] = await Promise.all([
        fetch('/api/settings'),
        supabase.from('profiles').select('full_name, username').eq('id', user?.id ?? '').maybeSingle(),
        fetch('/api/providers')
      ]);
      const settingsData = settingsRes.ok ? await settingsRes.json() : null;
      setTheme(settingsData?.settings?.theme === 'light' ? 'light' : 'dark');
      setDefaultProviderId(settingsData?.settings?.default_provider_id ?? '');
      setDefaultModel(settingsData?.settings?.default_model ?? '');
      setFullName((profileRes as any)?.data?.full_name ?? '');
      setUsername((profileRes as any)?.data?.username ?? '');
      if (providersRes.ok) {
        const d = await providersRes.json();
        setProviders(d.providers ?? []);
      }
      setLoading(false);
    })();
  }, []);

  function applyTheme(next: 'dark' | 'light') {
    setTheme(next);
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    try { window.localStorage.setItem('theme', next); } catch { /* ignore */ }
    document.documentElement.classList.toggle('light', next === 'light');
  }

  async function save() {
    setSaving(true);
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        theme,
        locale,
        default_provider_id: defaultProviderId || null,
        default_model: defaultModel || null,
        full_name: fullName.trim() || undefined,
        username: username.trim() || undefined
      })
    });
    setSaving(false);
    if (res.ok) {
      toast(t.settings.saved, 'success');
    } else {
      const data = await res.json().catch(() => ({}));
      toast(data.error ?? t.common.error, 'error');
    }
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const selectedProvider = providers.find((p) => p.id === defaultProviderId);
  const modelOptions = selectedProvider?.models?.filter((m) => m.is_enabled !== false).map((m) => m.model_id) ?? [];
  const inputClass = 'mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-3.5 py-2.5 text-sm outline-none focus:border-ink-muted placeholder:text-ink-muted';
  const labelClass = 'text-[11px] font-medium text-ink-secondary';

  if (loading) {
    return <div className="h-full bg-ink-bg p-6 space-y-4"><div className="skeleton h-10 w-48" /><div className="skeleton h-96 w-full max-w-3xl" /></div>;
  }

  return (
    <div className="h-full overflow-y-auto bg-ink-bg">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="pb-6 border-b border-ink-border">
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-3">
            <Settings className="h-6 w-6 text-ink-secondary" strokeWidth={1.5} />
            {t.settings.title}
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">{t.settings.subtitle}</p>
        </div>

        <div className="py-6 space-y-8 pb-16">
          {/* Profile */}
          <section className="rounded-2xl border border-ink-border bg-ink-surface p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{t.settings.profile}</h2>
            <div className="mt-4 flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-ink-elevated border border-ink-border flex items-center justify-center text-2xl font-semibold">
                {(fullName || email).slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{fullName || email}</p>
                <p className="text-xs text-ink-muted truncate">{email}</p>
              </div>
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="s-fullname">{t.settings.fullName}</label>
                <input id="s-fullname" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} autoComplete="name" />
              </div>
              <div>
                <label className={labelClass} htmlFor="s-username">{t.settings.username}</label>
                <input id="s-username" value={username} onChange={(e) => setUsername(e.target.value)} className={inputClass} autoComplete="username" />
              </div>
            </div>
          </section>

          {/* Appearance */}
          <section className="rounded-2xl border border-ink-border bg-ink-surface p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{t.settings.appearance}</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-6">
              <div>
                <span className={labelClass}>{t.settings.theme}</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.settings.theme}>
                  {([
                    { id: 'dark', label: t.settings.dark, icon: Moon },
                    { id: 'light', label: t.settings.light, icon: Sun }
                  ] as const).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      role="radio"
                      aria-checked={theme === id}
                      onClick={() => applyTheme(id)}
                      className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm transition-colors ${theme === id ? 'border-ink-muted bg-ink-bg text-ink-text' : 'border-ink-border text-ink-secondary hover:text-ink-text'}`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelClass}><Languages className="inline h-3.5 w-3.5 me-1" strokeWidth={1.75} />{t.settings.language}</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.settings.language}>
                  {([
                    { id: 'en', label: 'English' },
                    { id: 'fa', label: 'فارسی' }
                  ] as const).map(({ id, label }) => (
                    <button
                      key={id}
                      role="radio"
                      aria-checked={locale === id}
                      onClick={() => setLocale(id)}
                      className={`rounded-xl border px-4 py-3 text-sm transition-colors ${locale === id ? 'border-ink-muted bg-ink-bg text-ink-text' : 'border-ink-border text-ink-secondary hover:text-ink-text'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-ink-muted">فارسی switches the interface to RTL layout.</p>
              </div>
            </div>
          </section>

          {/* Defaults */}
          <section className="rounded-2xl border border-ink-border bg-ink-surface p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{t.settings.defaults}</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="s-provider">{t.settings.defaultProvider}</label>
                <select id="s-provider" value={defaultProviderId} onChange={(e) => { setDefaultProviderId(e.target.value); setDefaultModel(''); }} className={`${inputClass} appearance-none`}>
                  <option value="">None</option>
                  {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="s-model">{t.settings.defaultModel}</label>
                <select id="s-model" value={defaultModel} onChange={(e) => setDefaultModel(e.target.value)} className={`${inputClass} appearance-none font-mono text-[13px]`}>
                  <option value="">Provider default</option>
                  {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
          </section>

          {/* Shortcuts */}
          <section className="rounded-2xl border border-ink-border bg-ink-surface p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary flex items-center gap-2"><Keyboard className="h-4 w-4" strokeWidth={1.75} />Keyboard shortcuts</h2>
            <ul className="mt-3 text-sm text-ink-secondary divide-y divide-ink-border">
              {[
                ['⌘ / Ctrl + K', 'Focus conversation search'],
                ['Enter', 'Send message'],
                ['Shift + Enter', 'New line in composer'],
                ['Esc', 'Close dialogs and popovers']
              ].map(([keys, action]) => (
                <li key={keys} className="py-2.5 flex items-center justify-between gap-4">
                  <span>{action}</span>
                  <kbd className="text-[11px] font-mono border border-ink-border rounded-md px-2 py-1 bg-ink-bg whitespace-nowrap">{keys}</kbd>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <button onClick={signOut} className="flex items-center gap-2 text-sm text-ink-secondary hover:text-ink-danger transition-colors">
              <LogOut className="h-4 w-4 rtl:rotate-180" strokeWidth={1.5} />
              {t.sidebar.signOut}
            </button>
            <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-6 py-2.5 transition-opacity hover:opacity-90 disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2} />}
              {t.settings.save}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
