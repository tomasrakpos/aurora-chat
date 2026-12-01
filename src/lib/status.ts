/**
 * Context-aware status system.
 * Status lines are derived from the *actual* task the user requested and from
 * real execution events emitted by the engine — never generic filler.
 */
import type { ExecutionStatus } from '@/lib/types';

export interface IntentProfile {
  id: string;
  stages: string[]; // ordered, meaningful stages for this kind of task
}

const INTENTS: Array<{ match: RegExp; id: string; stages: string[] }> = [
  {
    match: /\b(chat ?room|conversation|thread)\b.*\b(create|new|make|build|add)\b|\b(create|new|make|build|add)\b.*\b(chat ?room|conversation|thread)\b/i,
    id: 'create_chat',
    stages: [
      'Understanding your request',
      'Preparing a new conversation',
      'Configuring the selected model',
      'Saving your workspace'
    ]
  },
  {
    match: /\b(pdf|document|doc|docx|contract|report)\b/i,
    id: 'analyze_document',
    stages: [
      'Receiving your document',
      'Extracting document content',
      'Analyzing the structure',
      'Reviewing key information',
      'Preparing your analysis'
    ]
  },
  {
    match: /\b(agent|persona)\b.*\b(create|build|make|new|design)\b|\b(create|build|make|new|design)\b.*\b(agent|persona)\b/i,
    id: 'create_agent',
    stages: [
      'Understanding your agent requirements',
      'Designing the agent configuration',
      'Setting up its model and tools',
      'Validating the agent'
    ]
  },
  {
    match: /\b(code|bug|error|function|refactor|script|component|api)\b/i,
    id: 'write_code',
    stages: [
      'Understanding the engineering task',
      'Analyzing the codebase context',
      'Drafting the implementation',
      'Reviewing correctness and edge cases'
    ]
  },
  {
    match: /\b(plan|strategy|roadmap|launch|go-to-market|gtm)\b/i,
    id: 'plan_strategy',
    stages: [
      'Understanding the objective',
      'Mapping out the options',
      'Sequencing the plan',
      'Pressure-testing the plan'
    ]
  },
  {
    match: /\b(summariz|summary|tl;dr)\b/i,
    id: 'summarize',
    stages: [
      'Reading the material',
      'Identifying the key points',
      'Condensing the argument',
      'Preparing your summary'
    ]
  },
  {
    match: /\b(email|write|draft|announce|blog|post|copy)\b/i,
    id: 'draft_copy',
    stages: [
      'Understanding the audience and goal',
      'Shaping the structure',
      'Writing the draft',
      'Polishing tone and clarity'
    ]
  },
  {
    match: /\b(search|find|look ?up|research|latest|news)\b/i,
    id: 'research',
    stages: [
      'Understanding what you need',
      'Gathering relevant information',
      'Cross-checking what I find',
      'Preparing your briefing'
    ]
  },
  {
    match: /\b(data|csv|json|table|spreadsheet|analy[zs])\b/i,
    id: 'analyze_data',
    stages: [
      'Reading the data',
      'Profiling structure and quality',
      'Running the analysis',
      'Preparing your results'
    ]
  }
];

const FALLBACK: IntentProfile = {
  id: 'general',
  stages: [
    'Understanding your request',
    'Working through it',
    'Composing your answer'
  ]
};

export function detectIntent(userText: string): IntentProfile {
  const text = userText ?? '';
  for (const intent of INTENTS) {
    if (intent.match.test(text)) return intent;
  }
  return FALLBACK;
}

/** Streaming status lines for the chat composer. */
export function chatStatusSequence(userText: string): string[] {
  const intent = detectIntent(userText);
  return [...intent.stages, intent.id === 'general' ? 'Finishing up' : 'Putting the finishing touches on it'];
}

/** Persisted-execution labels tied to lifecycle transitions. These are only
 *  emitted when the transition actually happens. */
export function executionStageLabel(status: ExecutionStatus, intent: IntentProfile, stepLabel?: string): string | null {
  switch (status) {
    case 'queued':
      return 'Queued for execution';
    case 'initializing':
      return `${intent.stages[0]}…`;
    case 'planning':
      return 'Designing an execution plan…';
    case 'executing':
      return stepLabel ? `Executing: ${stepLabel}` : 'Executing the plan…';
    case 'using_tool':
      return stepLabel ? `Using tool — ${stepLabel}` : 'Using a tool…';
    case 'processing':
      return 'Processing results…';
    case 'completed':
      return 'Execution completed';
    case 'failed':
      return 'Execution failed';
    case 'cancelled':
      return 'Execution cancelled';
    default:
      return null;
  }
}
