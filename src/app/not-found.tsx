import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-ink-bg text-ink-text px-6 text-center">
      <p className="font-display text-8xl font-medium tracking-tight gold-text">404</p>
      <p className="text-sm text-ink-secondary">That page doesn&rsquo;t exist — or you don&rsquo;t have access to it.</p>
      <Link href="/chat" className="rounded-xl bg-ink-accent text-ink-accent-fg text-sm font-semibold px-5 py-2.5 hover:brightness-110 transition-all">
        Back to your workspace
      </Link>
    </div>
  );
}
