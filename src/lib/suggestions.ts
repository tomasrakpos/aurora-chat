/**
 * Context-aware suggestion engine.
 * Uses the conversation content + capabilities of the workspace to propose a
 * small number of concrete, actionable next steps. Pure local heuristics —
 * deterministic, fast and never fabricated.
 */

export type SuggestionAction =
  | { kind: 'send_message'; text: string }
  | { kind: 'navigate'; href: string }
  | { kind: 'open_settings' }
  | { kind: 'create_agent' };

export interface Suggestion {
  id: string;
  text: string;
  action: SuggestionAction;
  reason: string;
}

interface SuggestionContext {
  lastUserMessage: string;
  lastAssistantMessage?: string;
  hasFiles: boolean;
  hasAgents: boolean;
  hasEnabledProviders: boolean;
  fileNames?: string[];
}

interface Rule {
  match: RegExp;
  suggestions: Suggestion[];
}

export function generateSuggestions(ctx: SuggestionContext): Suggestion[] {
  const text = (ctx.lastUserMessage || '').toLowerCase();
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  const push = (s: Suggestion) => {
    if (out.length >= 3) return;
    if (seen.has(s.id)) return;
    seen.add(s.id);
    out.push(s);
  };

  const fileHint = (ctx.fileNames && ctx.fileNames[0]) || 'your document';

  const rules: Rule[] = [
    {
      match: /\b(pdf|document|doc|file|upload)\b/,
      suggestions: [
        { id: 'summarize-doc', text: `Summarize ${fileHint}`, action: { kind: 'send_message', text: `Summarize ${fileHint} in a structured brief with key points and action items.` }, reason: 'Document detected' },
        { id: 'extract-doc', text: 'Extract key entities and dates', action: { kind: 'send_message', text: `Extract all key entities, dates, amounts and dates from ${fileHint} as a table.` }, reason: 'Document detected' },
        { id: 'questions-doc', text: 'Generate study questions', action: { kind: 'send_message', text: `Generate 10 probing questions (with answers) covering the important content of ${fileHint}.` }, reason: 'Document detected' }
      ]
    },
    {
      match: /\b(agent|assistant persona|custom ai)\b/,
      suggestions: [
        { id: 'agent-prompt', text: 'Add a system prompt', action: { kind: 'navigate', href: '/agents' }, reason: 'Agent creation in progress' },
        { id: 'agent-tools', text: 'Configure agent tools', action: { kind: 'navigate', href: '/agents' }, reason: 'Agent creation in progress' },
        { id: 'agent-test', text: 'Test the agent with a sample task', action: { kind: 'navigate', href: '/agents' }, reason: 'Agent creation in progress' }
      ]
    },
    {
      match: /\b(code|bug|error|function|typescript|python|sql|regex)\b/,
      suggestions: [
        { id: 'code-explain', text: 'Explain the code step by step', action: { kind: 'send_message', text: 'Explain the code above step by step, including edge cases and complexity.' }, reason: 'Code discussion' },
        { id: 'code-tests', text: 'Generate unit tests', action: { kind: 'send_message', text: 'Write unit tests for the code above, covering edge cases and failure paths.' }, reason: 'Code discussion' },
        { id: 'code-review', text: 'Review for production readiness', action: { kind: 'send_message', text: 'Review the code above for production readiness: security, performance and maintainability. List concrete fixes.' }, reason: 'Code discussion' }
      ]
    },
    {
      match: /\b(email|write|draft|blog|post|copy|marketing|content)\b/,
      suggestions: [
        { id: 'tone-variant', text: 'Rewrite in a different tone', action: { kind: 'send_message', text: 'Rewrite the above in a more formal, executive tone.' }, reason: 'Writing task' },
        { id: 'shorten', text: 'Make it shorter', action: { kind: 'send_message', text: 'Compress the above to half the length without losing substance.' }, reason: 'Writing task' },
        { id: 'translate', text: 'Translate to Persian', action: { kind: 'send_message', text: 'Translate the above into Persian, keeping a professional register.' }, reason: 'Writing task' }
      ]
    },
    {
      match: /\b(plan|strategy|roadmap|launch|project)\b/,
      suggestions: [
        { id: 'plan-risks', text: 'Identify risks and mitigations', action: { kind: 'send_message', text: 'List the top risks in the plan above, with mitigations and owners for each.' }, reason: 'Planning task' },
        { id: 'plan-timeline', text: 'Turn this into a timeline', action: { kind: 'send_message', text: 'Convert the plan above into a week-by-week timeline with milestones.' }, reason: 'Planning task' }
      ]
    }
  ];

  for (const rule of rules) {
    if (rule.match.test(text)) rule.suggestions.forEach(push);
  }

  if (ctx.hasFiles && out.length === 0) {
    push({ id: 'summarize-doc', text: `Summarize ${fileHint}`, action: { kind: 'send_message', text: `Summarize ${fileHint} in a structured brief.` }, reason: 'Files attached' });
  }

  // Workspace-level nudges when nothing conversation-specific matched.
  if (out.length === 0) {
    if (!ctx.hasEnabledProviders) {
      push({ id: 'add-provider', text: 'Connect your first AI provider', action: { kind: 'navigate', href: '/providers' }, reason: 'No provider configured yet' });
    } else if (!ctx.hasAgents) {
      push({ id: 'create-first-agent', text: 'Create a specialized agent', action: { kind: 'create_agent' }, reason: 'Agents unlock task execution' });
    }
    push({ id: 'deep-dive', text: 'Go deeper on this answer', action: { kind: 'send_message', text: 'Go deeper: expand on the most important point in your last answer with examples.' }, reason: 'Continue the conversation' });
    push({ id: 'action-items', text: 'Extract action items', action: { kind: 'send_message', text: 'Extract every concrete action item from the conversation as a checklist.' }, reason: 'Continue the conversation' });
  }

  return out.slice(0, 3);
}
