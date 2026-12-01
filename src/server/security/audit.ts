import type { AuthenticatedContext } from '@/server/auth/guard';
import { sanitizeLogMeta, logger } from '@/server/logging/logger';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';

export async function recordAuditLog(
  ctx: Pick<AuthenticatedContext, 'userId' | 'mode' | 'admin'>,
  action: string,
  resource: string | null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  const safeMeta = sanitizeLogMeta(metadata) as Record<string, unknown>;
  logger.info('audit_event', { userId: ctx.userId, action, resource, metadata: safeMeta });

  try {
    if (ctx.mode === 'supabase' && ctx.admin) {
      await ctx.admin.from('audit_logs').insert({
        user_id: ctx.userId,
        action,
        resource,
        metadata: safeMeta,
      });
      return;
    }

    const db = readLocalDb();
    db.audit_logs.push({
      id: db.audit_logs.length + 1,
      user_id: ctx.userId,
      action,
      resource,
      metadata: safeMeta,
      created_at: new Date().toISOString(),
    });
    writeLocalDb(db);
  } catch (err) {
    logger.warn('audit_log_write_failed', {
      action,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
