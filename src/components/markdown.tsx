'use client';
import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ className, children, ...props }: any) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement | null>(null);
  const language = /language-(\w+)/.exec(className ?? '')?.[1];

  const copy = async () => {
    const text = preRef.current?.innerText ?? '';
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="relative group my-3 rounded-xl border border-ink-border overflow-hidden">
      <div className="flex items-center justify-between h-8 px-3 bg-ink-elevated border-b border-ink-border">
        <span className="text-[10px] uppercase tracking-wider text-ink-muted font-mono">{language ?? 'code'}</span>
        <button onClick={copy} className="flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink-text transition-colors" aria-label="Copy code">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre ref={preRef} className="!my-0 !rounded-none !border-0">
        <code className={className} {...props}>{children}</code>
      </pre>
    </div>
  );
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          code({ className, children, ...props }: any) {
            const isInline = !className && !String(children).includes('\n');
            if (isInline) {
              return <code className={className} {...props}>{children}</code>;
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          a({ children, ...props }: any) {
            return <a target="_blank" rel="noopener noreferrer nofollow" {...props}>{children}</a>;
          }
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
