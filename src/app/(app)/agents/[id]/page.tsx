'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Bot, Loader2, Play, Square, Copy, Check, Trash2, ChevronDown,
  CircleDot, CheckCircle2, XCircle, Wrench, ListTree, FileText, Save, SlidersHorizontal
} from 'lucide-react';
import { useLocale } from '@/components/locale-provider';
import { useToast } from '@/components/toast';
import { Markdown } from '@/components/markdown';
import { AgentAvatar, AVATAR_ICONS, AVATAR_TINTS } from '@/components/agent-avatar';
import { ExecutionStatusBadge } from '@/components/execution-status';
import { use } from 'react';

interface AgentFull {
  id: string;
  name: string;
  description: string | null;
  avatar: { icon: string; tint: string };
  system_instructions: string;
  provider_id: string | null;
  model: string | null;
  temperature: number;
  max_tokens: number;
  tools: string[];
  knowledge: string[];
  memory_setting: 'none' | 'conversation';
  permissions: { allowWeb: boolean; allowFiles: boolean };
  status: 'active' | 'paused' | 'archived';
  agent_executions_count?: number;
}

interface ExecSummary {
  id: string;
  task: string;
  status: string;
  progress: number;
  current_step: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

interface ExecEvent {
  seq: number;
  type: string;
  label: string;
  detail: string | null;
  created_at: string;
}

const TOOL_OPTIONS = [
  { id: 'deep_analysis', label: 'Deep analysis pass', hint: 'A critical-review pass runs after drafting and corrects flaws.' },
  { id: 'code', label: 'Code specialist', hint: 'Senior-engineer mindset, idiomatic production code.' },
  { id: 'structured_output', label: 'Structured JSON output', hint: 'Final answer is strict JSON instead of prose.' },
  { id: 'summarize', label: 'Executive summary', hint: 'Final answer is delivered as a concise executive brief.' }
];

export default function AgentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const toast = useToast();
  const { messages: t } = useLocale();
  const { id: agentId } = use(params);

  const [agent, setAgent] = useState<AgentFull | null>(null);
  const [providers, setProviders] = useState<Array<{ id: string; name: string; default_model: string | null; is_enabled: boolean; models: Array<{ model_id: string; is_enabled?: boolean }> }>>([]);
  const [executions, setExecutions] = useState<ExecSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [form, setForm] = useState<AgentFull | null>(null);
  const [saving, setSaving] = useState(false);

  // Run console state
  const [task, setTask] = useState('');
  const [running, setRunning] = useState(false);
  const [liveEvents, setLiveEvents] = useState<ExecEvent[]>([]);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [execStatus, setExecStatus] = useState<string>('queued');
  const [result, setResult] = useState<string | null>(null);
  const [liveExecId, setLiveExecId] = useState<string | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const [expandedExec, setExpandedExec] = useState<string | null>(null);
  const [execDetail, setExecDetail] = useState<Record<string, { events: ExecEvent[]; result: string | null }>>({});

  const load = useCallback(async () => {
    const [agentRes, providersRes] = await Promise.all([
      fetch(`/api/agents/${agentId}`),
      fetch('/api/providers')
    ]);
    if (!agentRes.ok) {
      toast('Agent not found', 'error');
      router.push('/agents');
      return;
    }
    const data = await agentRes.json();
    setAgent(data.agent);
    setForm(data.agent);
    setExecutions(data.executions ?? []);
    if (providersRes.ok) {
      const pd = await providersRes.json();
      setProviders(pd.providers ?? []);
    }
    setLoading(false);
  }, [agentId, router, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight });
  }, [liveEvents]);

  const selectedProvider = providers.find((p) => p.id === form?.provider_id);
  const modelOptions = useMemo(() => selectedProvider?.models?.filter((m) => m.is_enabled !== false).map((m) => m.model_id) ?? [], [selectedProvider]);

  /* ---------- save ---------- */
  async function save() {
    if (!form) return;
    setSaving(true);
    const res = await fetch(`/api/agents/${agentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        system_instructions: form.system_instructions,
        provider_id: form.provider_id || null,
        model: form.model || null,
        temperature: form.temperature,
        max_tokens: form.max_tokens,
        tools: form.tools,
        memory_setting: form.memory_setting,
        status: form.status,
        avatar: form.avatar
      })
    });
    setSaving(false);
    if (res.ok) {
      const { agent: updated } = await res.json();
      setAgent(updated);
      toast('Agent saved', 'success');
    } else {
      const data = await res.json().catch(() => ({}));
      toast(data.error ?? 'Save failed', 'error');
    }
  }

  /* ---------- run ---------- */
  async function runAgent() {
    const trimmed = task.trim();
    if (trimmed.length < 3 || running) return;

    // Auto-save dirty form fields first so the run uses what the user sees.
    if (JSON.stringify(agent) !== JSON.stringify(form)) {
      await save();
    }

    setRunning(true);
    setLiveEvents([]);
    setResult(null);
    setProgress(0);
    setExecStatus('queued');
    setCurrentStep('Queued for execution…');
    setLiveExecId(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(`/api/agents/${agentId}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: trimmed }),
        signal: controller.signal
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      const handle = (event: string, data: any) => {
        switch (event) {
          case 'execution':
            setLiveExecId(data.id);
            setExecStatus(data.status);
            break;
          case 'event':
            setLiveEvents((prev) => [...prev, data]);
            break;
          case 'status':
            setExecStatus(data.status);
            setCurrentStep(data.step);
            setProgress(data.progress ?? 0);
            break;
          case 'plan':
            setCurrentStep('Plan ready — executing…');
            break;
          case 'token':
            accumulated += data.content;
            setResult(accumulated);
            break;
          case 'done':
            setProgress(100);
            setExecStatus('completed');
            setCurrentStep('Completed');
            if (typeof data.result === 'string') setResult(data.result);
            break;
          case 'error':
            setExecStatus('failed');
            setCurrentStep(data.message ?? 'Execution failed');
            toast(data.message ?? 'Execution failed', 'error');
            break;
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          let event = 'message';
          let dataLine = '';
          for (const line of frame.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) {
            try {
              handle(event, JSON.parse(dataLine));
            } catch { /* ignore */ }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setExecStatus('cancelled');
        setCurrentStep('Cancelled');
      } else {
        setExecStatus('failed');
        toast((err as Error).message, 'error');
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
      // refresh history
      const res = await fetch(`/api/agents/${agentId}`);
      if (res.ok) {
        const data = await res.json();
        setExecutions(data.executions ?? []);
      }
    }
  }

  async function cancelRun() {
    if (liveExecId) {
      await fetch(`/api/executions/${liveExecId}/cancel`, { method: 'POST' }).catch(() => undefined);
    }
    abortRef.current?.abort();
  }

  /* ---------- history expand ---------- */
  async function toggleHistory(execId: string) {
    if (expandedExec === execId) {
      setExpandedExec(null);
      return;
    }
    setExpandedExec(execId);
    if (!execDetail[execId]) {
      const res = await fetch(`/api/executions/${execId}`);
      if (res.ok) {
        const data = await res.json();
        setExecDetail((prev) => ({
          ...prev,
          [execId]: { events: data.events ?? [], result: data.execution?.result ?? null }
        }));
      }
    }
  }

  if (loading || !form) {
    return (
      <div className="h-full bg-ink-bg p-6 space-y-4">
        <div className="skeleton h-10 w-64" />
        <div className="skeleton h-72 w-full" />
      </div>
    );
  }

  const inputClass = 'mt-1.5 w-full rounded-xl border border-ink-border bg-ink-surface px-3.5 py-2.5 text-sm outline-none focus:border-ink-muted placeholder:text-ink-muted';
  const labelClass = 'text-[11px] font-medium text-ink-secondary';

  return (
    <div className="h-full overflow-y-auto bg-ink-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Header */}
        <div className="flex items-center gap-4 pb-5 border-b border-ink-border flex-wrap">
          <button onClick={() => router.push('/agents')} aria-label="Back to agents" className="p-2 rounded-lg text-ink-muted hover:text-ink-text hover:bg-ink-surface transition-colors">
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" strokeWidth={1.75} />
          </button>
          <AgentAvatar icon={form.avatar.icon} tint={form.avatar.tint} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display font-medium text-2xl tracking-tight truncate">{agent?.name}</h1>
              <ExecutionStatusBadge status={form.status === 'active' ? 'active' : 'paused'} />
            </div>
            <p className="text-[12px] text-ink-muted mt-0.5 font-mono">{form.model ?? 'provider default model'}</p>
          </div>
          <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl border border-[rgb(var(--gold)/0.35)] text-ink-gold-strong hover:bg-[rgb(var(--gold)/0.06)] px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" strokeWidth={1.75} />}
            Save changes
          </button>
          <button
            onClick={async () => {
              if (!window.confirm(`Delete agent "${form.name}" permanently?`)) return;
              await fetch(`/api/agents/${agentId}`, { method: 'DELETE' });
              router.push('/agents');
            }}
            aria-label="Delete agent"
            className="p-2.5 rounded-xl border border-ink-border text-ink-muted hover:text-ink-danger hover:border-ink-danger/40 transition-colors"
          >
            <Trash2 className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        <div className="grid xl:grid-cols-5 gap-6 pt-6 pb-16">
          {/* ===== Run console + history ===== */}
          <section className="xl:col-span-3 space-y-6">
            <div className="panel p-5">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-gold-strong/90 flex items-center gap-2"><Play className="h-3.5 w-3.5" strokeWidth={1.75} />{t.agents.run}</h2>
              <textarea
                value={task}
                onChange={(e) => setTask(e.target.value)}
                rows={3}
                dir="auto"
                placeholder={t.agents.taskPlaceholder}
                className="mt-3 w-full rounded-xl border border-ink-border bg-ink-bg px-4 py-3 text-[15px] outline-none focus:border-[rgb(var(--gold)/0.5)] resize-y min-h-20 placeholder:text-ink-muted transition-colors"
              />
              <div className="flex items-center justify-between gap-3 mt-3">
                <p className="text-[11px] text-ink-muted">Real execution: plan → steps → tools → synthesis. Progress persists if you refresh.</p>
                {running ? (
                  <button onClick={cancelRun} className="flex items-center gap-2 rounded-xl border border-ink-danger/40 text-ink-danger px-4 py-2.5 text-sm font-medium hover:bg-ink-danger/10 transition-colors">
                    <Square className="h-4 w-4 fill-current" /> {t.chat.stop}
                  </button>
                ) : (
                  <button onClick={runAgent} disabled={task.trim().length < 3} className="flex items-center gap-2 rounded-xl bg-ink-accent text-ink-accent-fg px-5 py-2.5 text-sm font-semibold transition-all hover:brightness-110 disabled:opacity-40 shadow-[0_1px_2px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.25)]">
                    <Play className="h-4 w-4" strokeWidth={2} /> {t.agents.run}
                  </button>
                )}
              </div>

              {/* Live execution panel */}
              {(running || liveEvents.length > 0) && (
                <div className="mt-4 rounded-xl border border-ink-border bg-ink-bg overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-3 border-b border-ink-border">
                    <ExecutionStatusBadge status={execStatus} />
                    <span className="text-[12px] text-ink-secondary truncate flex-1">{currentStep}</span>
                    <span className="text-[11px] font-mono text-ink-muted tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-1 bg-ink-elevated">
                    <div className="h-full bg-ink-text transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
                  </div>
                  <div ref={timelineRef} className="max-h-56 overflow-y-auto px-4 py-3 space-y-2">
                    {liveEvents.map((evt, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-[12px] leading-snug animate-fade-up">
                        {evt.type === 'plan' && <ListTree className="h-3.5 w-3.5 mt-0.5 text-ink-secondary shrink-0" strokeWidth={1.75} />}
                        {evt.type === 'step' && <CircleDot className="h-3.5 w-3.5 mt-0.5 text-ink-secondary shrink-0" strokeWidth={1.75} />}
                        {(evt.type === 'tool_call' || evt.type === 'tool_result') && <Wrench className="h-3.5 w-3.5 mt-0.5 text-amber-300/80 shrink-0" strokeWidth={1.75} />}
                        {(evt.type === 'status' || evt.type === 'complete') && <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-ink-muted shrink-0" strokeWidth={1.75} />}
                        {evt.type === 'error' && <XCircle className="h-3.5 w-3.5 mt-0.5 text-ink-danger shrink-0" strokeWidth={1.75} />}
                        {evt.type === 'log' && <FileText className="h-3.5 w-3.5 mt-0.5 text-ink-muted shrink-0" strokeWidth={1.75} />}
                        <div className="min-w-0">
                          <span className="text-ink-text/90">{evt.label}</span>
                          {evt.detail && <pre className="mt-1 whitespace-pre-wrap text-[10.5px] text-ink-muted font-mono bg-ink-elevated border border-ink-border rounded-lg p-2 max-h-28 overflow-y-auto">{evt.detail}</pre>}
                        </div>
                      </div>
                    ))}
                    {running && liveEvents.length === 0 && (
                      <div className="flex items-center gap-2 text-[12px] text-ink-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Handing the task to {agent?.name}…</div>
                    )}
                  </div>
                </div>
              )}

              {/* Result */}
              {result && (
                <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-wider text-emerald-300/90 font-semibold">Result</span>
                    <button
                      onClick={async () => { await navigator.clipboard.writeText(result); setCopiedResult(true); window.setTimeout(() => setCopiedResult(false), 1600); }}
                      className="flex items-center gap-1.5 text-[11px] text-ink-muted hover:text-ink-text transition-colors"
                    >
                      {copiedResult ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      Copy
                    </button>
                  </div>
                  <div dir="auto" className="text-[14px]"><Markdown>{result}</Markdown></div>
                </div>
              )}
            </div>

            {/* History */}
            <div className="panel p-5">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-gold-strong/90">{t.agents.history}</h2>
              <div className="mt-3 divide-y divide-ink-border">
                {executions.length === 0 && <p className="py-6 text-sm text-ink-muted text-center">{t.agents.noHistory}</p>}
                {executions.map((exec) => (
                  <div key={exec.id} className="py-2.5">
                    <button onClick={() => toggleHistory(exec.id)} className="w-full flex items-center gap-3 text-start">
                      <ExecutionStatusBadge status={exec.status} compact />
                      <span className="flex-1 min-w-0 text-[13px] truncate text-ink-text/90">{exec.task}</span>
                      <span className="text-[10px] text-ink-muted font-mono shrink-0">{new Date(exec.created_at).toLocaleString()}</span>
                      <ChevronDown className={`h-4 w-4 text-ink-muted transition-transform ${expandedExec === exec.id ? 'rotate-180' : ''}`} strokeWidth={1.75} />
                    </button>
                    {expandedExec === exec.id && (
                      <div className="mt-3 ms-2 border-s border-ink-border ps-4 space-y-2 animate-fade-up">
                        {(execDetail[exec.id]?.events ?? []).map((evt) => (
                          <div key={evt.seq} className="text-[11px] text-ink-secondary flex items-start gap-2">
                            <span className="text-ink-muted font-mono tabular-nums w-5">{evt.seq}</span>
                            <span>{evt.label}</span>
                          </div>
                        ))}
                        {execDetail[exec.id]?.result && (
                          <div dir="auto" className="text-[13px] rounded-xl border border-ink-border bg-ink-bg p-3 max-h-64 overflow-y-auto">
                            <Markdown>{execDetail[exec.id].result!}</Markdown>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ===== Settings form ===== */}
          <section className="xl:col-span-2 rounded-2xl border border-ink-border bg-ink-surface p-5 h-fit">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-gold-strong/90 flex items-center gap-2"><SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />Configuration</h2>

            <div className="mt-4 space-y-4">
              <div>
                <label className={labelClass} htmlFor="ag-name">{t.agents.name}</label>
                <input id="ag-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-desc">{t.agents.description}</label>
                <input id="ag-desc" value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
              </div>

              {/* Avatar */}
              <div>
                <span className={labelClass}>Avatar</span>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {Object.entries(AVATAR_ICONS).map(([icon, Icon]) => (
                    <button key={icon} type="button" onClick={() => setForm({ ...form, avatar: { ...form.avatar, icon } })} aria-label={icon}
                      className={`p-2 rounded-lg border transition-colors ${form.avatar.icon === icon ? 'border-ink-muted bg-ink-bg text-ink-text' : 'border-transparent text-ink-muted hover:text-ink-text'}`}>
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  ))}
                  <span className="w-px h-5 bg-ink-border" />
                  {Object.keys(AVATAR_TINTS).map((tint) => (
                    <button key={tint} type="button" onClick={() => setForm({ ...form, avatar: { ...form.avatar, tint } })} aria-label={`tint ${tint}`}
                      className={`h-6 w-6 rounded-full ${AVATAR_TINTS[tint]} border-2 transition-transform ${form.avatar.tint === tint ? 'border-white/70 scale-110' : 'border-transparent'}`} />
                  ))}
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="ag-provider">Provider</label>
                <select id="ag-provider" value={form.provider_id ?? ''} onChange={(e) => setForm({ ...form, provider_id: e.target.value || null, model: null })} className={`${inputClass} appearance-none`}>
                  <option value="">User default</option>
                  {providers.map((p) => <option key={p.id} value={p.id}>{p.name}{p.is_enabled ? '' : ' (disabled)'}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-model">{t.agents.model}</label>
                <select id="ag-model" value={form.model ?? ''} onChange={(e) => setForm({ ...form, model: e.target.value || null })} className={`${inputClass} appearance-none font-mono text-[13px]`}>
                  <option value="">Provider default{selectedProvider?.default_model ? ` (${selectedProvider.default_model})` : ''}</option>
                  {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                  {form.model && !modelOptions.includes(form.model) && <option value={form.model}>{form.model}</option>}
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="ag-temp">{t.agents.temperature}: <span className="font-mono text-ink-text">{form.temperature.toFixed(1)}</span></label>
                <input id="ag-temp" type="range" min={0} max={2} step={0.1} value={form.temperature} onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })} className="mt-2 w-full accent-zinc-300" />
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-tokens">{t.agents.maxTokens}</label>
                <input id="ag-tokens" type="number" min={1} max={200000} step={256} value={form.max_tokens} onChange={(e) => setForm({ ...form, max_tokens: Number(e.target.value) || 2048 })} className={`${inputClass} font-mono`} />
              </div>

              <div>
                <label className={labelClass} htmlFor="ag-instructions">{t.agents.instructions}</label>
                <textarea id="ag-instructions" rows={6} dir="auto" value={form.system_instructions} onChange={(e) => setForm({ ...form, system_instructions: e.target.value })} placeholder="You are… Always… Never… Output format…" className={`${inputClass} font-mono text-[12.5px] leading-relaxed`} />
              </div>

              <fieldset>
                <span className={labelClass}>{t.agents.tools}</span>
                <div className="mt-1.5 space-y-2">
                  {TOOL_OPTIONS.map((tool) => {
                    const checked = form.tools.includes(tool.id);
                    return (
                      <label key={tool.id} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${checked ? 'border-ink-muted bg-ink-bg' : 'border-ink-border hover:border-ink-muted'}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setForm({ ...form, tools: checked ? form.tools.filter((x) => x !== tool.id) : [...form.tools, tool.id] })}
                          className="mt-0.5 accent-zinc-300"
                        />
                        <span>
                          <span className="text-[13px] font-medium block">{tool.label}</span>
                          <span className="text-[11px] text-ink-muted leading-snug block mt-0.5">{tool.hint}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="ag-memory">{t.agents.memory}</label>
                  <select id="ag-memory" value={form.memory_setting} onChange={(e) => setForm({ ...form, memory_setting: e.target.value as any })} className={`${inputClass} appearance-none`}>
                    <option value="conversation">{t.agents.memoryConversation}</option>
                    <option value="none">{t.agents.memoryNone}</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="ag-status">Status</label>
                  <select id="ag-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })} className={`${inputClass} appearance-none`}>
                    <option value="active">{t.agents.statusActive}</option>
                    <option value="paused">{t.agents.statusPaused}</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
