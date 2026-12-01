'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bot, Plus, Loader2, X, Copy, Trash2, Play } from 'lucide-react';
import { AgentAvatar, AVATAR_ICONS, AVATAR_TINTS } from '@/components/agent-avatar';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';

interface AgentCard {
  id: string;
  name: string;
  description: string | null;
  avatar: { icon: string; tint: string };
  model: string | null;
  status: 'active' | 'paused' | 'archived';
  updated_at: string;
  providers: { name: string; type: string; status: string } | null;
}

function AgentsInner() {
  const { messages: t } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [agents, setAgents] = useState<AgentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const refresh = useCallback(async () => {
    const res = await fetch('/api/agents');
    if (res.ok) {
      const { agents: rows } = await res.json();
      setAgents(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const duplicateAgent = useCallback(async (id: string) => {
    const res = await fetch(`/api/agents/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { agent } = await res.json();
      toast('Agent duplicated', 'success');
      router.push(`/agents/${agent.id}`);
    } else {
      toast('Duplicate failed', 'error');
    }
  }, [router, toast]);

  const deleteAgent = useCallback(async (agent: AgentCard) => {
    if (!window.confirm(`Delete agent "${agent.name}" and its execution history?`)) return;
    const res = await fetch(`/api/agents/${agent.id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Agent deleted', 'success');
      setAgents((prev) => prev.filter((a) => a.id !== agent.id));
    } else {
      toast('Delete failed', 'error');
    }
  }, [toast]);

  return (
    <div className="h-full overflow-y-auto bg-ink-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-ink-border">
          <div>
            <span className="eyebrow"><span className="inline-block h-px w-6 bg-[rgb(var(--gold)/0.7)]" />Atelier</span>
            <h1 className="mt-2 font-display font-medium text-[28px] sm:text-3xl tracking-tight leading-[1.1]">{t.agents.title}</h1>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-xl leading-relaxed">{t.agents.subtitle}</p>
          </div>
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-semibold px-4 py-2.5 transition-all hover:brightness-110 shadow-[0_1px_2px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.25)]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t.agents.create}
          </button>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-56" />)}
          </div>
        ) : agents.length === 0 ? (
          <div className="pt-16 pb-24 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[rgb(var(--gold)/0.35)] bg-[rgb(var(--gold)/0.07)] flex items-center justify-center">
              <Bot className="h-6 w-6 text-ink-gold" strokeWidth={1.5} />
            </div>
            <h2 className="mt-6 font-display text-xl font-medium">{t.agents.empty}</h2>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-sm mx-auto">{t.agents.emptyHint}</p>
            <button onClick={() => setCreateOpen(true)} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-4 py-2.5">
              <Plus className="h-4 w-4" strokeWidth={2} /> {t.agents.create}
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6 pb-16">
            {agents.map((agent) => (
              <div key={agent.id} className="group panel lift p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AgentAvatar icon={agent.avatar?.icon ?? 'sparkles'} tint={agent.avatar?.tint ?? 'graphite'} />
                    <div className="min-w-0">
                      <h2 className="font-display font-medium truncate tracking-tight">{agent.name}</h2>
                      <p className="text-[11px] text-ink-muted truncate">{agent.providers?.name ?? 'No provider'}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] uppercase tracking-wider rounded-full border px-2 py-1 shrink-0 ${agent.status === 'active' ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10' : 'text-ink-muted border-ink-border'}`}>
                    {agent.status}
                  </span>
                </div>

                <p className="text-[12.5px] leading-snug text-ink-secondary line-clamp-2 min-h-[2.5em]">{agent.description || 'No description provided.'}</p>

                <p className="text-[11px] text-ink-muted font-mono truncate">{agent.model ?? 'no model assigned'}</p>

                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-ink-border">
                  <Link href={`/agents/${agent.id}`} className="flex items-center gap-1.5 text-xs rounded-lg bg-ink-accent text-ink-accent-fg px-3 py-2 font-medium transition-all hover:brightness-110">
                    <Play className="h-3.5 w-3.5" strokeWidth={2} />
                    {t.agents.run}
                  </Link>
                  <div className="flex-1" />
                  <button onClick={() => duplicateAgent(agent.id)} title={t.agents.duplicate} aria-label={t.agents.duplicate} className="p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-elevated transition-colors">
                    <Copy className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button onClick={() => deleteAgent(agent)} title="Delete" aria-label="Delete agent" className="p-2 rounded-lg text-ink-muted hover:text-ink-danger hover:bg-ink-elevated transition-colors">
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {createOpen && <CreateAgentModal onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

function CreateAgentModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [providers, setProviders] = useState<Array<{ id: string; name: string; default_model: string | null; models: Array<{ model_id: string }> }>>([]);
  const [form, setForm] = useState({
    name: '',
    description: '',
    system_instructions: '',
    provider_id: '',
    model: '',
    icon: 'sparkles',
    tint: 'graphite'
  });

  useEffect(() => {
    fetch('/api/providers').then((r) => r.ok ? r.json() : null).then((d) => {
      if (d?.providers) setProviders(d.providers.filter((p: any) => p.is_enabled));
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selectedProvider = providers.find((p) => p.id === form.provider_id);
  const modelOptions = selectedProvider?.models?.filter((m: any) => m.is_enabled !== false).map((m) => m.model_id) ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const res = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim(),
        description: form.description.trim() || null,
        system_instructions: form.system_instructions.trim(),
        provider_id: form.provider_id || null,
        model: form.model || null,
        avatar: { icon: form.icon, tint: form.tint }
      })
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast(data.error ?? 'Failed to create agent', 'error');
      return;
    }
    const { agent } = await res.json();
    toast('Agent created — configure it, then run a task', 'success');
    router.push(`/agents/${agent.id}`);
  }

  const inputClass = 'mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-3.5 py-2.5 text-sm outline-none focus:border-ink-muted placeholder:text-ink-muted';
  const labelClass = 'text-[11px] font-medium text-ink-secondary';

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Create agent" className="relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-ink-border bg-ink-elevated shadow-pop animate-fade-up">
        <div className="sticky top-0 bg-ink-elevated/95 backdrop-blur px-6 pt-5 pb-4 border-b border-ink-border flex items-center justify-between z-10">
          <h2 className="text-lg font-semibold tracking-tight">Create agent</h2>
          <button onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-ink-muted hover:text-ink-text"><X className="h-5 w-5" strokeWidth={1.75} /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <AgentAvatar icon={form.icon} tint={form.tint} size="lg" />
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(AVATAR_ICONS).map((icon) => {
                const Icon = AVATAR_ICONS[icon];
                return (
                  <button key={icon} type="button" onClick={() => setForm((f) => ({ ...f, icon }))} aria-label={icon} className={`p-2 rounded-lg border transition-colors ${form.icon === icon ? 'border-ink-muted bg-ink-surface text-ink-text' : 'border-transparent text-ink-muted hover:text-ink-text'}`}>
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="a-name">Agent name</label>
            <input id="a-name" required autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Contract Reviewer" className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="a-desc">Description</label>
            <input id="a-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="What does this agent do?" className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="a-provider">Provider</label>
            <select id="a-provider" value={form.provider_id} onChange={(e) => setForm((f) => ({ ...f, provider_id: e.target.value, model: '' }))} className={`${inputClass} appearance-none`}>
              <option value="">No preference (use my default)</option>
              {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="a-model">Model</label>
            <select id="a-model" value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))} className={`${inputClass} appearance-none font-mono text-[13px]`}>
              <option value="">Provider default{selectedProvider?.default_model ? ` (${selectedProvider.default_model})` : ''}</option>
              {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="a-instructions">System instructions</label>
            <textarea id="a-instructions" rows={3} value={form.system_instructions} onChange={(e) => setForm((f) => ({ ...f, system_instructions: e.target.value }))} placeholder="You are… Speak like… Always…" className={inputClass} />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-ink-border">
            <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm text-ink-secondary hover:text-ink-text">Cancel</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-medium px-5 py-2.5 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Create agent
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  return (
    <Suspense>
      <AgentsInner />
    </Suspense>
  );
}
