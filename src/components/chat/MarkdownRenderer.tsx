'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Terminal } from 'lucide-react';
import { detectTextDirection } from '@/lib/utils';

function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3.5 overflow-hidden rounded-xl border border-border bg-[#101012] text-[#F5F5F5]"
    >
      <div className="flex items-center justify-between border-b border-[#242428] bg-[#161619] px-3.5 py-1.5 text-[11px] text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Terminal className="h-3 w-3" />
          <span>{language || 'code'}</span>
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[#A1A1AA] hover:bg-[#242429] hover:text-white transition-colors"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs font-mono leading-relaxed m-0">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  const naturalDir = detectTextDirection(content);

  return (
    <div dir={naturalDir} className="aurora-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code(props) {
            const { children, className, ...rest } = props;
            const match = /language-([\w-]+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');

            if (isBlock) {
              return <CodeBlock language={match?.[1] ?? 'text'} code={text} />;
            }

            return (
              <code
                dir="ltr"
                className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[0.82em] text-fg"
                {...rest}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
