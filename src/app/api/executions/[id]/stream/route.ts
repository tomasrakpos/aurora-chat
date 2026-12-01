import { requireAuth } from '@/server/auth/guard';
import { handleApiError } from '@/server/errors/app-error';
import { getAgentExecution } from '@/server/executions/execution.service';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth(request);
    const { id } = await context.params;
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const TERMINAL = new Set(['completed', 'failed', 'cancelled', 'waiting_for_user']);
        let lastEventSeq = 0;

        try {
          for (let tick = 0; tick < 120; tick++) {
            if (request.signal.aborted) break;
            const execution = await getAgentExecution(ctx, id);
            const newEvents = (execution.events ?? []).filter((e) => e.seq > lastEventSeq);
            if (newEvents.length > 0 || tick === 0) {
              for (const ev of newEvents) {
                lastEventSeq = Math.max(lastEventSeq, ev.seq);
              }
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ execution })}\n\n`),
              );
            }
            if (TERMINAL.has(execution.status)) {
              break;
            }
            await new Promise((r) => setTimeout(r, 450));
          }
        } catch {
          // stream closed
        } finally {
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    return handleApiError(err, 'GET /api/executions/[id]/stream');
  }
}
