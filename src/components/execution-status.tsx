import {
  Clock, Loader2, CheckCircle2, XCircle, Ban, CircleDashed, Brain, CirclePlay, Wrench, Hourglass, Archive
} from 'lucide-react';

const CONFIG: Record<string, { label: string; icon: any; className: string }> = {
  queued: { label: 'Queued', icon: CircleDashed, className: 'text-ink-muted border-ink-border bg-ink-surface' },
  initializing: { label: 'Initializing', icon: Loader2, className: 'text-amber-200 border-amber-300/20 bg-amber-300/10' },
  planning: { label: 'Planning', icon: Brain, className: 'text-amber-200 border-amber-300/20 bg-amber-300/10' },
  executing: { label: 'Executing', icon: CirclePlay, className: 'text-sky-300 border-sky-400/20 bg-sky-400/10' },
  using_tool: { label: 'Using tool', icon: Wrench, className: 'text-violet-300 border-violet-400/20 bg-violet-400/10' },
  processing: { label: 'Processing', icon: Hourglass, className: 'text-sky-300 border-sky-400/20 bg-sky-400/10' },
  waiting_for_user: { label: 'Waiting for you', icon: Clock, className: 'text-amber-200 border-amber-300/20 bg-amber-300/10' },
  completed: { label: 'Completed', icon: CheckCircle2, className: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10' },
  failed: { label: 'Failed', icon: XCircle, className: 'text-red-400 border-red-400/20 bg-red-400/10' },
  cancelled: { label: 'Cancelled', icon: Ban, className: 'text-ink-muted border-ink-border bg-ink-surface' },
  active: { label: 'Active', icon: CheckCircle2, className: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10' },
  paused: { label: 'Paused', icon: Archive, className: 'text-ink-muted border-ink-border bg-ink-surface' }
};

export function ExecutionStatusBadge({ status, compact = false }: { status: string; compact?: boolean }) {
  const cfg = CONFIG[status] ?? CONFIG.queued;
  const Icon = cfg.icon;
  const spin = status === 'initializing' || status === 'planning' || status === 'using_tool';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${cfg.className}`}>
      <Icon className={`${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} ${spin ? 'animate-spin' : ''}`} strokeWidth={1.75} />
      {!compact && cfg.label}
    </span>
  );
}
