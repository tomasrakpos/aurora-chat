'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus, Loader2, X, Zap, Pencil, Trash2, ChevronDown, CheckCircle2, ExternalLink, Save, FlaskConical
} from 'lucide-react';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';
import { PROVIDER_TYPES } from '@/lib/providers/registry';
import type { ProviderType } from '@/lib/types';

interface ProviderModel {
  id: string;
  model_id: string;
  name: string | null;
  is_custom: boolean;
  is_free: boolean;
  is_enabled: boolean;
}

interface ProviderView {
  id: string;
  name: string;
  type: ProviderType;
  base_url: string | null;
  default_model: string | null;
  organization_id: string | null;
  project_id: string | null;
  custom_headers: Record<string, string>;
  description: string | null;
  is_enabled: boolean;
  status: 'unknown' | 'operational' | 'error' | 'testing';
  last_tested_at: string | null;
  last_error: string | null;
  created_at: string;
  has_credential: boolean;
  models: ProviderModel[];
}

const TYPE_OPTIONS = Object.values(PROVIDER_TYPES).map((m) => ({ value: m.type, label: m.label }));

export default function ProvidersPage() {
  const { messages: t } = useLocale();
  const toast = useToast();
  const [providers, setProviders] = useState<ProviderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderView | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; latency_ms?: number; error?: string | null; models_found?: number | null }>>({});
  const [discoveringId, setDiscoveringId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [togglingModelId, setTogglingModelId] = useState<string | null>(null);
  const [enablingFreeId, setEnablingFreeId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/providers');
    if (res.ok) {
      const { providers: rows } = await res.json();
      setProviders(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const testConnection = useCallback(async (id: string) => {
    setTestingId(id);
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'testing' } : p)));
    try {
      const res = await fetch(`/api/providers/${id}/test`, { method: 'POST' });
      const data = await res.json();
      setTestResults((prev) => ({ ...prev, [id]: data }));
      toast(data.ok ? `Connection OK — ${data.latency_ms}ms` : `Connection failed: ${data.error ?? 'unknown error'}`, data.ok ? 'success' : 'error');
    } catch {
      toast('Connection test failed', 'error');
    } finally {
      setTestingId(null);
      refresh();
    }
  }, [refresh, toast]);

  const toggleModel = useCallback(async (providerId: string, model: ProviderModel) => {
    const next = !model.is_enabled;
    setTogglingModelId(model.id);
    // Optimistic flip; roll back on failure.
    setProviders((prev) => prev.map((p) => (p.id === providerId
      ? { ...p, models: p.models.map((m) => (m.id === model.id ? { ...m, is_enabled: next } : m)) }
      : p)));
    try {
      const res = await fetch(`/api/models/${model.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_enabled: next })
      });
      if (!res.ok) throw new Error();
    } catch {
      toast('Failed to update the model', 'error');
      setProviders((prev) => prev.map((p) => (p.id === providerId
        ? { ...p, models: p.models.map((m) => (m.id === model.id ? { ...m, is_enabled: !next } : m)) }
        : p)));
    } finally {
      setTogglingModelId(null);
    }
  }, [toast]);

  const enableFreeModels = useCallback(async (providerId: string) => {
    setEnablingFreeId(providerId);
    try {
      const res = await fetch(`/api/providers/${providerId}/models/enable-free`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      toast(data.enabled > 0 ? `Enabled ${data.enabled} free model${data.enabled === 1 ? '' : 's'}` : 'No disabled free models left', 'success');
      await refresh();
    } catch {
      toast('Failed to enable free models', 'error');
    } finally {
      setEnablingFreeId(null);
    }
  }, [refresh, toast]);

  const discoverModels = useCallback(async (id: string) => {
    setDiscoveringId(id);
    try {
      const res = await fetch(`/api/providers/${id}/models`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Discovery failed');
      toast(`Synced ${data.discovered} models — ${data.free ?? 0} free, ready to use`, 'success');
      refresh();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setDiscoveringId(null);
    }
  }, [refresh, toast]);

  const toggleEnabled = useCallback(async (p: ProviderView) => {
    setProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_enabled: !x.is_enabled } : x)));
    const res = await fetch(`/api/providers/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: !p.is_enabled })
    });
    if (!res.ok) {
      toast('Failed to update provider', 'error');
      refresh();
    }
  }, [refresh, toast]);

  const removeProvider = useCallback(async (p: ProviderView) => {
    if (!window.confirm(`Delete provider "${p.name}" and its encrypted credential? This cannot be undone.`)) return;
    const res = await fetch(`/api/providers/${p.id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Provider deleted', 'success');
      refresh();
    } else {
      toast('Delete failed', 'error');
    }
  }, [refresh, toast]);

  const statusStyle = (s: ProviderView['status']) =>
    s === 'operational' ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10'
    : s === 'error' ? 'text-red-400 border-red-400/20 bg-red-400/10'
    : s === 'testing' ? 'text-amber-300 border-amber-300/20 bg-amber-300/10'
    : 'text-ink-muted border-ink-border bg-ink-surface';

  return (
    <div className="h-full overflow-y-auto bg-ink-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-ink-border">
          <div>
            <span className="eyebrow"><span className="inline-block h-px w-6 bg-[rgb(var(--gold)/0.7)]" />Infrastructure</span>
            <h1 className="mt-2 font-display font-medium text-[28px] sm:text-3xl tracking-tight leading-[1.1]">{t.providers.title}</h1>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-xl leading-relaxed">{t.providers.subtitle}</p>
          </div>
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-semibold px-4 py-2.5 transition-all hover:brightness-110 shadow-[0_1px_2px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.25)]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t.providers.add}
          </button>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 gap-4 pt-6">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-48" />)}
          </div>
        ) : providers.length === 0 ? (
          <div className="pt-16 pb-24 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[rgb(var(--gold)/0.35)] bg-[rgb(var(--gold)/0.07)] flex items-center justify-center">
              <Zap className="h-6 w-6 text-ink-gold" strokeWidth={1.5} />
            </div>
            <h2 className="mt-6 font-display text-xl font-medium">{t.providers.empty}</h2>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-sm mx-auto">{t.providers.emptyHint}</p>
            <button onClick={() => { setEditing(null); setModalOpen(true); }} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-4 py-2.5">
              <Plus className="h-4 w-4" strokeWidth={2} /> {t.providers.add}
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4 pt-6 pb-16">
            {providers.map((p) => {
              const testResult = testResults[p.id];
              return (
                <section key={p.id} className="panel lift p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold truncate">{p.name}</h2>
                        <span className="text-[9px] uppercase tracking-[0.2em] text-ink-muted border border-ink-border rounded px-1.5 py-0.5 shrink-0">{PROVIDER_TYPES[p.type]?.label ?? p.type}</span>
                      </div>
                      <p className="mt-1 text-[11px] font-mono text-ink-muted truncate" title={p.base_url ?? ''}>{p.base_url ?? 'default endpoint'}</p>
                    </div>
                    <button
                      role="switch"
                      aria-checked={p.is_enabled}
                      aria-label={p.is_enabled ? t.providers.disable : t.providers.enable}
                      onClick={() => toggleEnabled(p)}
                      className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${p.is_enabled ? 'bg-emerald-500/80' : 'bg-ink-border'}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${p.is_enabled ? 'start-[22px]' : 'start-0.5'}`} />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${statusStyle(p.status)}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${p.status === 'operational' ? 'bg-emerald-400' : p.status === 'error' ? 'bg-red-400' : p.status === 'testing' ? 'bg-amber-300 animate-pulse2' : 'bg-zinc-400'}`} />
                      {t.providers.status[p.status]}
                    </span>
                    {p.has_credential ? (
                      <span className="text-ink-muted">{t.providers.credentialStored}</span>
                    ) : (
                      <span className="text-amber-300/80">{t.providers.credentialMissing}</span>
                    )}
                    {p.last_tested_at && <span className="text-ink-muted">· tested {new Date(p.last_tested_at).toLocaleString()}</span>}
                  </div>

                  {p.status === 'error' && p.last_error && (
                    <p className="text-[11px] leading-snug text-red-300/90 bg-red-400/5 border border-red-400/15 rounded-lg px-3 py-2 break-words">{p.last_error}</p>
                  )}
                  {testResult && (
                    <p className={`text-[11px] rounded-lg px-3 py-2 border ${testResult.ok ? 'text-emerald-300/90 border-emerald-400/15 bg-emerald-400/5' : 'text-red-300/90 border-red-400/15 bg-red-400/5'}`}>
                      {testResult.ok
                        ? `Handshake OK in ${testResult.latency_ms}ms${testResult.models_found != null ? ` · ${testResult.models_found} models visible` : ''}`
                        : `Handshake failed: ${testResult.error}`}
                    </p>
                  )}

                  <div className="text-[11px] text-ink-secondary flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0"><span className="text-ink-muted">Default model:</span> <span className="font-mono">{p.default_model ?? '—'}</span></span>
                    <span className="text-ink-border">|</span>
                    <button
                      onClick={() => setExpandedId((cur) => (cur === p.id ? null : p.id))}
                      aria-expanded={expandedId === p.id}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 -my-1 text-ink-secondary hover:text-ink-text hover:bg-ink-elevated transition-colors"
                    >
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${expandedId === p.id ? 'rotate-180' : ''}`} strokeWidth={1.75} />
                      {p.models.filter((m) => m.is_enabled).length}/{p.models.length} models enabled
                      {p.models.some((m) => m.is_free) && <span className="text-emerald-400/90">· {p.models.filter((m) => m.is_free).length} free</span>}
                    </button>
                  </div>

                  {expandedId === p.id && (
                    <div className="rounded-xl border border-ink-border bg-ink-bg/40 overflow-hidden animate-fade-up">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-ink-border">
                        <p className="text-[9px] uppercase tracking-[0.2em] text-ink-muted">Models — free ones start enabled</p>
                        {p.models.some((m) => m.is_free && !m.is_enabled) && (
                          <button
                            onClick={() => enableFreeModels(p.id)}
                            disabled={enablingFreeId === p.id}
                            className="flex items-center gap-1 text-[10px] font-medium rounded-md border border-emerald-400/25 bg-emerald-400/10 text-emerald-300 px-2 py-1 hover:bg-emerald-400/15 transition-colors disabled:opacity-60"
                          >
                            {enablingFreeId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" strokeWidth={1.75} />}
                            Enable free
                          </button>
                        )}
                      </div>
                      <ul className="max-h-64 overflow-y-auto overscroll-contain divide-y divide-ink-border/60">
                        {p.models.length === 0 && <li className="px-3 py-4 text-[11px] text-ink-muted text-center">No models yet — press Discover models.</li>}
                        {p.models.map((m) => (
                          <li key={m.id} className="model-row flex items-center gap-2 px-3 py-1.5 hover:bg-ink-surface/60 transition-colors">
                            <span className="flex-1 min-w-0 font-mono text-[11px] truncate" title={m.model_id}>{m.model_id}</span>
                            {m.is_custom && <span className="shrink-0 text-[8px] uppercase tracking-wide text-ink-muted border border-ink-border rounded px-1 py-0.5">custom</span>}
                            <span className={`shrink-0 text-[8px] font-semibold uppercase tracking-wide rounded px-1.5 py-0.5 border ${m.is_free ? 'text-emerald-300 border-emerald-400/25 bg-emerald-400/10' : 'text-amber-300/90 border-amber-300/20 bg-amber-300/5'}`}>
                              {m.is_free ? 'free' : 'paid'}
                            </span>
                            <button
                              role="switch"
                              aria-checked={m.is_enabled}
                              aria-label={`${m.is_enabled ? 'Disable' : 'Enable'} ${m.model_id}`}
                              disabled={togglingModelId === m.id}
                              onClick={() => toggleModel(p.id, m)}
                              className={`relative h-5 w-9 rounded-full transition-colors duration-200 shrink-0 disabled:opacity-60 ${m.is_enabled ? 'bg-emerald-500/80' : 'bg-ink-border'}`}
                            >
                              <span className={`absolute top-0.5 start-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${m.is_enabled ? 'translate-x-4 rtl:-translate-x-4' : 'translate-x-0'}`} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-auto pt-1 border-t border-ink-border">
                    <button onClick={() => testConnection(p.id)} disabled={testingId === p.id} className="flex items-center gap-1.5 text-xs rounded-lg border border-ink-border px-2.5 py-2 text-ink-secondary hover:text-ink-text hover:bg-ink-elevated transition-colors disabled:opacity-60">
                      {testingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      {t.providers.test}
                    </button>
                    <button onClick={() => discoverModels(p.id)} disabled={discoveringId === p.id} className="flex items-center gap-1.5 text-xs rounded-lg border border-ink-border px-2.5 py-2 text-ink-secondary hover:text-ink-text hover:bg-ink-elevated transition-colors disabled:opacity-60">
                      {discoveringId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      {t.providers.discoverModels}
                    </button>
                    <div className="flex-1" />
                    <button onClick={() => { setEditing(p); setModalOpen(true); }} aria-label={t.providers.edit} title={t.providers.edit} className="p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-elevated transition-colors">
                      <Pencil className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button onClick={() => removeProvider(p)} aria-label={t.providers.delete} title={t.providers.delete} className="p-2 rounded-lg text-ink-muted hover:text-ink-danger hover:bg-ink-elevated transition-colors">
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <ProviderModal
          initial={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(created) => {
            setModalOpen(false);
            refresh().then(() => {
              // Fresh providers: let the system detect free vs paid models itself.
              if (created?.canDiscover) discoverModels(created.id);
            });
          }}
        />
      )}
    </div>
  );
}

/* ================= Provider form modal ================= */

function ProviderModal({
  initial,
  onClose,
  onSaved
}: {
  initial: ProviderView | null;
  onClose: () => void;
  onSaved: (created?: { id: string; canDiscover: boolean }) => void;
}) {
  const { messages: t } = useLocale();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    type: (initial?.type ?? 'openai') as ProviderType,
    base_url: initial?.base_url ?? '',
    api_key: '',
    default_model: initial?.default_model ?? '',
    custom_model: '',
    organization_id: initial?.organization_id ?? '',
    project_id: initial?.project_id ?? '',
    description: initial?.description ?? '',
    custom_headers: initial?.custom_headers && Object.keys(initial.custom_headers).length ? JSON.stringify(initial.custom_headers, null, 2) : ''
  });
  const [error, setError] = useState<string | null>(null);

  const meta = PROVIDER_TYPES[form.type];
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const defaultBase = meta.defaultBaseUrl;
  const docsUrl = meta.docsUrl;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let headers: Record<string, string> | null = null;
    if (form.custom_headers.trim()) {
      try {
        headers = JSON.parse(form.custom_headers);
        if (headers && (typeof headers !== 'object' || Array.isArray(headers))) throw new Error('not an object');
      } catch {
        setError('Custom headers must be a valid JSON object, e.g. { "X-Title": "My App" }');
        return;
      }
    }

    setSaving(true);
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      type: form.type,
      base_url: form.base_url.trim() || null,
      default_model: form.default_model.trim() || null,
      organization_id: form.organization_id.trim() || null,
      project_id: form.project_id.trim() || null,
      description: form.description.trim() || null,
      custom_headers: headers
    };
    if (form.api_key.trim()) payload.api_key = form.api_key.trim();
    const customModel = form.custom_model.trim();
    if (customModel) payload.custom_models = [customModel];

    const res = await fetch(initial ? `/api/providers/${initial.id}` : '/api/providers', {
      method: initial ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    setSaving(false);

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error ?? 'Failed to save provider');
      return;
    }

    // Register typed custom model too (discovery seeds defaults; custom adds explicitly)
    if (initial && customModel) {
      await fetch(`/api/providers/${initial.id}/models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: customModel })
      }).catch(() => undefined);
    }

    toast(initial ? 'Provider updated' : 'Provider added — detecting free models…', 'success');
    const createdId: string | undefined = data?.provider?.id;
    onSaved(initial || !createdId ? undefined : { id: createdId, canDiscover: meta.supportsDiscovery });
  }

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const inputClass = 'mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-3.5 py-2.5 text-sm outline-none focus:border-ink-muted placeholder:text-ink-muted';
  const labelClass = 'text-[11px] font-medium text-ink-secondary';

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={initial ? 'Edit provider' : 'Add provider'} className="relative w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-ink-border bg-ink-elevated shadow-pop animate-fade-up">
        <div className="sticky top-0 bg-ink-elevated/95 backdrop-blur px-6 pt-5 pb-4 border-b border-ink-border flex items-center justify-between gap-4 z-10">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{initial ? `${t.providers.edit} — ${initial.name}` : t.providers.add}</h2>
            <p className="text-[11px] text-ink-muted mt-0.5">{t.providers.keyNeverShown}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-surface transition-colors">
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-5">
          {/* Type + name */}
          <div className="grid sm:grid-cols-5 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="p-type" className={labelClass}>{t.providers.type}</label>
              <select id="p-type" value={form.type} onChange={set('type')} className={`${inputClass} appearance-none`}>
                {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="p-name" className={labelClass}>{t.providers.name}</label>
              <input id="p-name" required value={form.name} onChange={set('name')} placeholder="e.g. Production OpenAI" className={inputClass} />
            </div>
          </div>

          {/* Base URL */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="p-baseurl" className={labelClass}>{t.providers.baseUrl}{meta.requiresBaseUrl && <span className="text-ink-danger"> *</span>}</label>
              {docsUrl && (
                <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-ink-muted hover:text-ink-text flex items-center gap-1">
                  Get a key <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input id="p-baseurl" value={form.base_url} onChange={set('base_url')} placeholder={defaultBase ?? 'https://your-endpoint.example.com/v1'} className={`${inputClass} font-mono text-[13px]`} />
            <p className="mt-1 text-[10px] text-ink-muted">HTTPS only. Private/internal IPs and hostnames are blocked (SSRF protection). Leave empty to use the provider default.</p>
          </div>

          {/* API key */}
          <div>
            <label htmlFor="p-key" className={labelClass}>{meta.apiKeyLabel}</label>
            <input
              id="p-key"
              type="password"
              autoComplete="off"
              value={form.api_key}
              onChange={set('api_key')}
              placeholder={initial?.has_credential ? '••••••••  — leave empty to keep the stored key' : meta.apiKeyHint}
              className={`${inputClass} font-mono text-[13px]`}
            />
            {initial?.has_credential && <p className="mt-1 text-[10px] text-emerald-300/80 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> An encrypted credential is stored for this provider.</p>}
          </div>

          {/* Default + custom model */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-default-model" className={labelClass}>{t.providers.defaultModel}</label>
              <input id="p-default-model" value={form.default_model} onChange={set('default_model')} placeholder={meta.defaultModels[0] ?? 'model-id'} className={`${inputClass} font-mono text-[13px]`} list={`models-${form.type}`} />
              <datalist id={`models-${form.type}`}>
                {meta.defaultModels.map((m) => <option key={m} value={m} />)}
              </datalist>
            </div>
            <div>
              <label htmlFor="p-custom-model" className={labelClass}>{t.providers.customModel}</label>
              <input id="p-custom-model" value={form.custom_model} onChange={set('custom_model')} placeholder="my-org/my-model" className={`${inputClass} font-mono text-[13px]`} />
            </div>
          </div>

          {/* Advanced: org/project */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-org" className={labelClass}>{t.providers.organizationId} <span className="text-ink-muted">(optional)</span></label>
              <input id="p-org" value={form.organization_id} onChange={set('organization_id')} placeholder="org-..." className={`${inputClass} font-mono text-[13px]`} />
            </div>
            <div>
              <label htmlFor="p-project" className={labelClass}>{t.providers.projectId} <span className="text-ink-muted">(optional)</span></label>
              <input id="p-project" value={form.project_id} onChange={set('project_id')} placeholder="proj-..." className={`${inputClass} font-mono text-[13px]`} />
            </div>
          </div>

          {/* Custom headers */}
          <div>
            <label htmlFor="p-headers" className={labelClass}>{t.providers.customHeaders} <span className="text-ink-muted">(optional)</span></label>
            <textarea id="p-headers" rows={3} value={form.custom_headers} onChange={set('custom_headers')} placeholder='{ "X-Title": "My App" }' className={`${inputClass} font-mono text-[12px]`} spellCheck={false} />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="p-desc" className={labelClass}>{t.providers.description} <span className="text-ink-muted">(optional)</span></label>
            <input id="p-desc" value={form.description} onChange={set('description')} placeholder="What is this provider used for?" className={inputClass} />
          </div>

          {error && <p role="alert" className="text-sm text-ink-danger border border-ink-danger/30 bg-ink-danger/10 rounded-xl px-4 py-2.5">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-ink-border">
            <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm text-ink-secondary hover:text-ink-text transition-colors">{t.common.cancel}</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-5 py-2.5 transition-all hover:brightness-110 disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" strokeWidth={1.75} />}
              {t.providers.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
