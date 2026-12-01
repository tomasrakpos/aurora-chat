import type { MessageRecord, SuggestionRecord } from '@/types/domain';
import type { NormalizedUsage } from '@/server/ai/types';

export type ChatStreamEvent =
  | {
      type: 'task_status';
      stage: string;
      label: string;
      progress: number;
    }
  | {
      type: 'user_message';
      message: MessageRecord;
    }
  | {
      type: 'assistant_start';
      messageId: string;
      model: string;
      providerId: string;
    }
  | {
      type: 'delta';
      text: string;
    }
  | {
      type: 'usage';
      usage: NormalizedUsage;
      durationMs: number;
      estimatedCostUsd: number | null;
    }
  | {
      type: 'suggestions';
      items: SuggestionRecord[];
    }
  | {
      type: 'done';
      message: MessageRecord;
      conversationTitle?: string;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

export function encodeSseEvent(event: ChatStreamEvent): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}
