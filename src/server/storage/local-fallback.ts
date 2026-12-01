import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AgentExecutionRecord,
  AgentRecord,
  AgentToolRecord,
  ConversationRecord,
  ExecutionEventRecord,
  FileRecord,
  MessageRecord,
  ModelRecord,
  Profile,
  ProviderRecord,
  SuggestionRecord,
  UsageRecord,
  UserSettings,
  Workspace,
} from '@/types/domain';
import type { EncryptedSecretEnvelope } from '@/server/security/encryption';

export interface LocalAuthUser {
  id: string;
  email: string;
  password_hash: string;
  salt: string;
  created_at: string;
}

export interface LocalSandboxDatabase {
  users: LocalAuthUser[];
  sessions: Record<string, { user_id: string; email: string; expires_at: number }>;
  profiles: Profile[];
  user_settings: UserSettings[];
  workspaces: Workspace[];
  workspace_members: Array<{ workspace_id: string; user_id: string; role: 'owner' | 'admin' | 'member'; joined_at: string }>;
  providers: Array<Omit<ProviderRecord, 'has_credentials' | 'key_hint' | 'credential_valid'>>;
  provider_credentials: Record<string, EncryptedSecretEnvelope & { updated_at: string }>;
  models: ModelRecord[];
  agents: AgentRecord[];
  agent_tools: AgentToolRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  agent_executions: AgentExecutionRecord[];
  execution_events: ExecutionEventRecord[];
  files: FileRecord[];
  suggestions: SuggestionRecord[];
  usage_records: UsageRecord[];
  audit_logs: Array<{ id: number; user_id: string | null; action: string; resource: string | null; metadata: Record<string, unknown>; created_at: string }>;
}

const EMPTY_DB: LocalSandboxDatabase = {
  users: [],
  sessions: {},
  profiles: [],
  user_settings: [],
  workspaces: [],
  workspace_members: [],
  providers: [],
  provider_credentials: {},
  models: [],
  agents: [],
  agent_tools: [],
  conversations: [],
  messages: [],
  agent_executions: [],
  execution_events: [],
  files: [],
  suggestions: [],
  usage_records: [],
  audit_logs: [],
};

let memoryDb: LocalSandboxDatabase | null = null;
let supabaseReachableCache: { reachable: boolean; checkedAt: number } | null = null;

function getStorePath(): string {
  const dir = path.join(process.cwd(), '.local');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, 'aurora-dev-store.json');
}

export function readLocalDb(): LocalSandboxDatabase {
  if (process.env.NODE_ENV === 'test') {
    if (!memoryDb) memoryDb = structuredClone(EMPTY_DB);
    return memoryDb;
  }
  const filePath = getStorePath();
  if (!fs.existsSync(filePath)) {
    const fresh = structuredClone(EMPTY_DB);
    fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return { ...structuredClone(EMPTY_DB), ...JSON.parse(raw) };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

export function writeLocalDb(db: LocalSandboxDatabase): void {
  if (process.env.NODE_ENV === 'test') {
    memoryDb = db;
    return;
  }
  const filePath = getStorePath();
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8');
}

export function resetLocalDbForTest(): void {
  memoryDb = structuredClone(EMPTY_DB);
}

/**
 * Checks whether Supabase HTTPS endpoint is reachable from the current server runtime.
 * In production (Vercel), this always uses Supabase directly.
 * In firewalled local/E2B dev containers or automated tests, falls back cleanly.
 */
export async function isSupabaseReachableFromServer(): Promise<boolean> {
  if (process.env.NODE_ENV === 'test' || process.env.AURORA_FORCE_LOCAL_STORE === 'true') {
    return false;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return false;
  }
  if (Boolean(process.env.VERCEL)) {
    return true;
  }
  if (supabaseReachableCache && Date.now() - supabaseReachableCache.checkedAt < 30_000) {
    return supabaseReachableCache.reachable;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${url}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey: anonKey },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const ok = res.ok || res.status < 500;
    supabaseReachableCache = { reachable: ok, checkedAt: Date.now() };
    return ok;
  } catch {
    supabaseReachableCache = { reachable: false, checkedAt: Date.now() };
    return false;
  }
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}
