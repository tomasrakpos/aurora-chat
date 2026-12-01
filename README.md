# Aurora — Enterprise AI Agent Workspace

Aurora is a production-grade, multi-provider enterprise AI Agent Workspace built with **Next.js 15 (App Router)**, **React 19**, **TypeScript (strict)**, **Tailwind CSS**, and **Supabase PostgreSQL + Storage + Auth**.

---

## Core Architecture

### 1. Multi-Provider AI Management & AES-256-GCM Credential Vault
- Supports **11 provider types**: OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq, Together AI, Mistral, Ollama, OpenAI-Compatible endpoints, and Custom HTTP endpoints.
- **Zero-Exposure Vault (`src/server/security/encryption.ts`)**: API keys are encrypted server-side at rest using **AES-256-GCM** with unique 96-bit IVs and 128-bit authentication tags (`provider_credentials` table). Plaintext keys and ciphertexts are never returned to the browser, stored in `localStorage`, or written to logs.
- **SSRF Protection (`src/server/security/ssrf.ts`)**: Custom provider Base URLs are validated against RFC1918 private networks (`10/8`, `172.16/12`, `192.168/16`), loopback, link-local/cloud metadata (`169.254.169.254`, `100.64/10`), non-HTTP schemes, embedded URL credentials, and DNS rebinding.
- **Live Health & Model Discovery**: Test provider connectivity with real latency measurements, sync remote model catalogs (`/models`, `/api/tags`), add custom model IDs, toggle per-model availability, and set provider/workspace default models.

### 2. Universal AI Model Routing Engine (`src/server/ai/router.ts`)
- Normalized request, response, and Server-Sent Events (SSE) streaming contracts across five protocol adapters:
  - `openai.adapter.ts` (OpenAI, OpenRouter, DeepSeek, Groq, Together AI, Mistral, OpenAI-compatible)
  - `anthropic.adapter.ts` (Anthropic Messages API SSE)
  - `gemini.adapter.ts` (Google Gemini `streamGenerateContent?alt=sse`)
  - `ollama.adapter.ts` (Ollama NDJSON `/api/chat` & `/api/tags`)
  - `custom-http.adapter.ts` (Custom enterprise HTTP JSON/SSE gateways)
- **Strict Explicit Routing**: Never silently switches providers without user consent; surfaces structured errors for rate limits (`429`), authentication failures (`401`/`403`), timeouts, and network errors; hides disconnected/disabled providers from model selectors.

### 3. AI Agent Builder & 10-Stage Execution Engine
- Create, edit, duplicate, chat with, or run structured tasks on custom agents configured with system instructions, preferred provider/model, temperature, max tokens, conversation memory policy, knowledge snippets, permissions, and built-in deterministic tools (`workspace_knowledge`, `document_inspector`, `math_evaluator`, `json_validator`, `text_metrics`, `action_planner`).
- Persisted execution state machine (`queued` → `initializing` → `planning` → `using_tool` → `waiting_for_user` → `executing` → `processing` → `completed` / `failed` / `cancelled`) with sequential `execution_events`, real-time SSE streaming (`/api/executions/[id]/stream`), and mid-flight cancellation (`/api/executions/[id]/cancel`).

### 4. Intelligent Task Status, Context-Aware Suggestions & Document Processing
- **Task Status System (`src/server/status/task-status.service.ts`)**: Emits real execution stage updates tailored to intent (document/PDF extraction, code engineering, workspace creation, agent execution, data analysis).
- **Suggestion System (`src/server/suggestions/suggestion.service.ts`)**: Generates actionable one-click follow-up chips persisted in `suggestions`.
- **Document Processing (`src/server/files/file.service.ts`)**: Validates MIME/extension and size limits, stores originals in private Supabase Storage (`workspace-files`), and extracts text from **PDF**, **DOCX**, **TXT**, **MD**, **CSV**, **JSON**, plus vision attachment support for **PNG/JPG/WEBP/GIF**.

### 5. Isolated Multi-Workspace, Monochrome UI & Bilingual RTL/LTR Support
- Strict **Supabase Row Level Security (RLS)** across all 17 tables (`supabase/migrations/0001_core_schema.sql`, `0002_rls_and_storage.sql`, documented in `docs/DATABASE_SCHEMA.md`).
- Formal monochrome dark (`#0B0B0C` / `#111113` / `#171719` / `#2A2A2E`) and light (`#FAFAFA` / `#F3F3F4` / `#FFFFFF` / `#E5E5E7`) themes.
- Full **English (`ltr`, Inter)** and **Persian (`rtl`, Vazirmatn)** localization with automatic per-paragraph `dir="auto"` alignment and `dir="ltr"` code blocks.

---

## Authentication: name + password only

The sign-in form collects exactly two fields — **a name** and **a password**. There is no email field,
and the browser never talks to Supabase: everything runs through the Next.js server.

```
browser ──(name, password)──▶ POST /api/auth/session ──▶ Supabase Auth (server-side)
        ◀──httpOnly cookie───                              + service-role provisioning
browser ──(cookie)──▶ /api/me, /api/chat/stream, …  ──▶ requireAuth (JWT verified server-side)
```

- `src/server/auth/identity.ts` normalizes the name (NFKC, collapsed whitespace, Persian `ي/ی` and `ك/ک`
  unified, case-insensitive) and maps it to a deterministic, non-reversible account address
  `u<32 hex>@id.aurora-workspace.app` (portable SHA-256 in `src/lib/identity`, verified against Node crypto
  and NIST vectors). No name→email table exists. Literal emails still work for accounts created earlier.
- Signup provisions the Auth user with the service role (`email_confirm: true`); the `handle_new_user`
  trigger creates the profile, personal workspace, membership and settings in the same transaction.
- The session is returned as **httpOnly, SameSite=Lax** cookies (`aurora_session_at`, `aurora_session_rt`),
  so no token is ever readable by JavaScript. `requireAuth` reads the cookie (Bearer tokens still work for
  API clients), rotates the access token via the refresh cookie, and bounds every Supabase call with a
  **10 s deadline**. Auth calls in `/api/auth/session` are bounded at **12 s**, the browser gives up at
  **20 s**, and every `apiFetch` call has a **25 s** ceiling — no request can hang for minutes.
- `DELETE /api/auth/session` signs out (clears both cookies). Auth attempts are rate limited
  (12/minute per IP) and failures return a generic, localized "Name or password is incorrect."

### Verifying the pipeline in production

`GET /api/auth/selftest?key=$AUTH_SELFTEST_KEY` runs the real chain — service-role provisioning,
trigger bootstrap, GoTrue password grant, cookie-guard resolution — with a throwaway identity, then
deletes it. Current production result: all five steps green, ~3 s total:

```json
{"ok":true,"steps":[{"name":"provision-user","ok":true,"ms":850},
 {"name":"bootstrap-rows","ok":true,"ms":855},{"name":"password-signin","ok":true,"ms":436},
 {"name":"cookie-guard","ok":true,"ms":338},{"name":"cleanup","ok":true,"ms":681}]}
```

---

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key>
# 32-byte hex key (64 hex chars) for AES-256-GCM credential encryption:
CREDENTIALS_ENCRYPTION_KEY=<64-char-hex-secret>
```

---

## Local Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

---

## Production Deployment

| Resource | Value |
| --- | --- |
| Live application | https://aurora-agent-workspace.vercel.app |
| Health probe | https://aurora-agent-workspace.vercel.app/api/health |
| Vercel project | `aurora-agent-workspace` (`prj_wl68QNyWmnq6ZYV5OjNAva4XnpJi`, team `tomasrakpos`) |
| Vercel deployment | `dpl_CtkhhrYRmPfAm2cw2FDiCfA497Ez` — state `READY`, commit `efefa74`, branch `arena/e91a3e80-aurora-chat` |
| Supabase project | `nwgaaisfepkreguyptop` (`https://nwgaaisfepkreguyptop.supabase.co`), 17 RLS-enabled tables + private `workspace-files` bucket |

Environment variables are configured for `production`, `preview`, and `development` on the Vercel project:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (encrypted), and `CREDENTIALS_ENCRYPTION_KEY` (encrypted AES-256-GCM master key).

Runtime mode is chosen automatically: when the process detects Vercel (`VERCEL` env), Aurora always talks to Supabase directly and refuses to fall back to the local sandbox store. `GET /api/health` reports the active mode plus secret-free configuration flags — production currently reports `{"status":"ok","backendMode":"supabase","supabaseConfigured":true,"serviceRoleConfigured":true,"credentialVaultConfigured":true}`. `GET /api/auth/session` reports the same for authentication (`{"nameAndPasswordOnly":true,"supabaseAuthConfigured":true,"provisioningConfigured":true,"sessionTransport":"httpOnly-cookie"}`).

### Connecting an AI provider

The deployment ships **without any AI credentials**, by design: no model is shown as available until a provider passes a real connection test. Sign in, then open **Providers → Add provider**, pick a type, paste your API key (optionally a Base URL / custom headers), run **Test connection**, then **Discover models** and enable the ones you want. Until then the composer, agents, and execution engine correctly report that no provider is configured instead of fabricating responses.

### Re-deploying

```bash
git push origin arena/e91a3e80-aurora-chat   # branch is linked to the Vercel project
```
