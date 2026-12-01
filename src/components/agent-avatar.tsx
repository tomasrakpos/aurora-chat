'use client';
import {
  Sparkles, Bot, Code2, PenLine, BarChart3, ShieldCheck, Rocket, Globe, Wrench
} from 'lucide-react';

export const AVATAR_ICONS: Record<string, any> = {
  sparkles: Sparkles,
  bot: Bot,
  code: Code2,
  pen: PenLine,
  chart: BarChart3,
  shield: ShieldCheck,
  rocket: Rocket,
  globe: Globe,
  wrench: Wrench
};

export const AVATAR_TINTS: Record<string, string> = {
  graphite: 'bg-[#232A42]',
  steel: 'bg-[#39415C]',
  silver: 'bg-[#6E6A5C]',
  emerald: 'bg-[#1F4632]',
  sand: 'bg-[#5C4A26]'
};

export function AgentAvatar({ icon, tint, size = 'md' }: { icon: string; tint: string; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = AVATAR_ICONS[icon] ?? Sparkles;
  const dim = size === 'lg' ? 'h-14 w-14 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl';
  const iconDim = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div className={`${dim} ${AVATAR_TINTS[tint] ?? AVATAR_TINTS.graphite} flex items-center justify-center shrink-0 border border-[rgb(var(--gold)/0.3)] shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]`}>
      <Icon className={`${iconDim} text-white/85`} strokeWidth={1.5} />
    </div>
  );
}
