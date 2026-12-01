/**
 * Server-only credential vault helpers. Uses the service-role client with
 * RLS-deny tables — plaintext keys exist only in memory inside route handlers.
 */
import 'server-only';
import { createAdminClient } from '@/lib/supabase/server';
import { decryptSecret, encryptSecret, secretFingerprint } from '@/lib/crypto';

export async function storeCredential(providerId: string, apiKey: string): Promise<string> {
  const encrypted = encryptSecret(apiKey);
  const admin = createAdminClient();
  const { error } = await admin.from('provider_credentials').upsert(
    {
      provider_id: providerId,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      auth_tag: encrypted.authTag,
      key_version: encrypted.keyVersion,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'provider_id' }
  );
  if (error) throw new Error(`Failed to store credential: ${error.message}`);
  return secretFingerprint(apiKey);
}

export async function loadCredential(providerId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('provider_credentials')
    .select('ciphertext, iv, auth_tag, key_version')
    .eq('provider_id', providerId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load credential: ${error.message}`);
  if (!data) return null;
  return decryptSecret({
    ciphertext: data.ciphertext,
    iv: data.iv,
    authTag: data.auth_tag,
    keyVersion: data.key_version
  });
}

export async function hasCredential(providerId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { count } = await admin
    .from('provider_credentials')
    .select('provider_id', { count: 'exact', head: true })
    .eq('provider_id', providerId);
  return (count ?? 0) > 0;
}

export async function deleteCredential(providerId: string): Promise<void> {
  const admin = createAdminClient();
  await admin.from('provider_credentials').delete().eq('provider_id', providerId);
}

export async function writeAuditLog(userId: string | null, action: string, resource?: string, metadata?: Record<string, unknown>) {
  try {
    const admin = createAdminClient();
    await admin.from('audit_logs').insert({ user_id: userId, action, resource, metadata: metadata ?? {} });
  } catch (err) {
    console.error('audit log failed', (err as Error).message);
  }
}
