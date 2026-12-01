import type { AuthenticatedContext } from '@/server/auth/guard';
import { AppError } from '@/server/errors/app-error';
import {
  decryptCredential,
  DecryptionKeyMismatchError,
  encryptCredential,
} from '@/server/security/encryption';
import { recordAuditLog } from '@/server/security/audit';
import { readLocalDb, writeLocalDb } from '@/server/storage/local-fallback';

export interface CredentialStatusSummary {
  hasCredentials: boolean;
  keyHint: string | null;
  credentialValid: boolean;
}

export async function saveProviderCredential(
  ctx: AuthenticatedContext,
  providerId: string,
  rawApiKey: string,
): Promise<CredentialStatusSummary> {
  const envelope = encryptCredential(rawApiKey, 1);
  const now = new Date().toISOString();

  if (ctx.mode === 'supabase') {
    if (!ctx.admin) {
      throw new AppError(
        'INTERNAL_ERROR',
        'SUPABASE_SERVICE_ROLE_KEY is required to write to the encrypted credential vault.',
        500,
      );
    }

    const { error } = await ctx.admin.from('provider_credentials').upsert(
      {
        provider_id: providerId,
        ciphertext: envelope.ciphertext,
        iv: envelope.iv,
        auth_tag: envelope.auth_tag,
        key_version: envelope.key_version,
        key_hint: envelope.key_hint,
        updated_at: now,
      },
      { onConflict: 'provider_id' },
    );

    if (error) {
      throw new AppError('INTERNAL_ERROR', 'Failed to store encrypted provider credential.', 500);
    }
  } else {
    const db = readLocalDb();
    db.provider_credentials[providerId] = {
      ...envelope,
      updated_at: now,
    };
    writeLocalDb(db);
  }

  await recordAuditLog(ctx, 'provider.credential_saved', providerId, {
    keyHint: envelope.key_hint,
  });

  return {
    hasCredentials: true,
    keyHint: envelope.key_hint,
    credentialValid: true,
  };
}

export async function deleteProviderCredential(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<void> {
  if (ctx.mode === 'supabase' && ctx.admin) {
    await ctx.admin.from('provider_credentials').delete().eq('provider_id', providerId);
  } else {
    const db = readLocalDb();
    delete db.provider_credentials[providerId];
    writeLocalDb(db);
  }
  await recordAuditLog(ctx, 'provider.credential_deleted', providerId);
}

export async function getCredentialSummariesForProviders(
  ctx: AuthenticatedContext,
  providerIds: string[],
): Promise<Record<string, CredentialStatusSummary>> {
  const result: Record<string, CredentialStatusSummary> = {};
  if (providerIds.length === 0) return result;

  if (ctx.mode === 'supabase' && ctx.admin) {
    const { data } = await ctx.admin
      .from('provider_credentials')
      .select('provider_id, ciphertext, iv, auth_tag, key_hint')
      .in('provider_id', providerIds);

    for (const row of data ?? []) {
      const pid = String(row.provider_id);
      let valid = true;
      try {
        decryptCredential({
          ciphertext: String(row.ciphertext),
          iv: String(row.iv),
          auth_tag: String(row.auth_tag),
        });
      } catch {
        valid = false;
      }
      result[pid] = {
        hasCredentials: true,
        keyHint: row.key_hint ? String(row.key_hint) : '••••',
        credentialValid: valid,
      };
    }
    return result;
  }

  const db = readLocalDb();
  for (const pid of providerIds) {
    const env = db.provider_credentials[pid];
    if (env) {
      let valid = true;
      try {
        decryptCredential(env);
      } catch {
        valid = false;
      }
      result[pid] = {
        hasCredentials: true,
        keyHint: env.key_hint || '••••',
        credentialValid: valid,
      };
    }
  }
  return result;
}

/**
 * Strictly server-internal helper: decrypts and returns plaintext API key ONLY
 * to outbound provider adapters during AI routing or connectivity tests.
 */
export async function resolveDecryptedApiKey(
  ctx: AuthenticatedContext,
  providerId: string,
): Promise<string | null> {
  if (ctx.mode === 'supabase' && ctx.admin) {
    const { data } = await ctx.admin
      .from('provider_credentials')
      .select('ciphertext, iv, auth_tag')
      .eq('provider_id', providerId)
      .maybeSingle();

    if (!data) return null;
    try {
      return decryptCredential({
        ciphertext: String(data.ciphertext),
        iv: String(data.iv),
        auth_tag: String(data.auth_tag),
      });
    } catch (err) {
      if (err instanceof DecryptionKeyMismatchError) {
        throw new AppError(
          'PROVIDER_AUTH_ERROR',
          'This provider API key was encrypted with a previous server key. Please open Provider Management and re-save your API key.',
          400,
        );
      }
      throw err;
    }
  }

  const db = readLocalDb();
  const env = db.provider_credentials[providerId];
  if (!env) return null;
  try {
    return decryptCredential(env);
  } catch (err) {
    if (err instanceof DecryptionKeyMismatchError) {
      throw new AppError(
        'PROVIDER_AUTH_ERROR',
        'Stored API key cannot be decrypted with current key. Please re-save your API key.',
        400,
      );
    }
    throw err;
  }
}
