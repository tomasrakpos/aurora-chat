# Aurora Workspace

The enterprise AI agent workspace. Connect the AI providers you trust, build agents, stream conversations and execute structured tasks from one secure, self-hostable product.

**Stack:** Next.js 15 (App Router, React 19) · TypeScript (strict) · Tailwind CSS · Supabase (Postgres 17 + Auth + RLS) · Server-Sent Events for streaming · AES-256-GCM credential vault · English & Persian (RTL) UI.

## What it does

- **Chat** — multi-turn streaming conversations with context-aware processing status (no filler text), discussion suggestions, file attachments (PDF/DOCX/TXT/CSV/Markdown), regenerate/edit, pin & rename, model picker across your connected providers.
- **Providers** — OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq, Together AI, Mistral, Ollama (local), or any OpenAI-compatible endpoint. API keys are encrypted at rest (AES-256-GCM), never shown again, never sent to the browser. SSRF-guarded base URLs, live connection tests, on-demand model discovery.
- **Agents** — build purpose-built agents: system instructions, model, temperature, max tokens, built-in tools (deep analysis, structured output, summary, code), memory setting, avatar. Run them against real providers with a live execution console: planner step, per-step progress, execution timeline, token streaming, cancel mid-run, full execution history and persisted results.
- **Usage** — token consumption, per-day activity, per-provider rollups, average latency, error rate and estimated cost (upper-bound list prices). Honest about gaps: providers that don't report usage show “not reported”, never fabricated numbers.
- **Settings** — profile, dark/light theme, English/فارسی with full RTL, default provider & model, sign out.
- **Workspaces** — personal workspaces with workspace switcher, per-workspace conversations and full row-level security isolation.
- **Security** — encrypted credentials, RLS on every table (`provider_credentials` is service-role-only), server-side-only service role key, SSRF protection on user-supplied URLs, rate limiting on mutations, audit logging of sensitive actions, security headers, zod validation on every mutating route.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase project values
npm run dev
```

### Environment variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable/anon key (browser-safe, RLS-enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key — **server only**, never exposed to the browser |
| `CREDENTIALS_ENCRYPTION_KEY` | 64 hex chars (32 bytes). Generate with `openssl rand -hex 32`. Used for the provider credential vault |

### Database

Schema lives in `supabase/migrations/20261201000000_init.sql` — 16 tables, full RLS, bootstrap trigger (new auth user → profile + personal workspace), storage bucket for attachments. Apply it to a Supabase project with the Supabase CLI (`supabase db push`) or by running the SQL in the SQL editor. Auth: email signup is enabled; the project ships with `mailer_autoconfirm` on for development — turn it off for production.

## Scripts

```bash
npm run dev        # develop
npm run build      # production build
npm start          # serve the production build
npm test           # vitest — crypto vault, SSRF guard, provider adapters, suggestions, status, rate limit, cost estimation
npm run typecheck  # tsc --noEmit
```

## Deployment (Vercel)

1. Create a Vercel project from this repository (framework preset: **Next.js**).
2. Add the four environment variables above (production + preview).
3. Deploy.
4. In Supabase → Authentication → URL Configuration, set **Site URL** to the deployed URL and add it to the **redirect allow-list**.

`/api/chat` and `/api/agents/[id]/run` are streaming SSE routes; on Vercel they run as serverless functions (configured `maxDuration = 300` for agent runs).

## Architecture notes

- **Adapter layer** (`src/lib/providers/adapters.ts`) — one canonical chat/stream/complete/discover interface over three wire families (OpenAI-compatible, Anthropic Messages, Gemini generateContent). Adding a provider type is a registry entry, not new plumbing.
- **Credential vault** (`src/lib/crypto.ts` + `src/lib/credentials.ts`) — AES-256-GCM, random IV per encryption, key version tag, auth-tag verification. Credentials are decrypted only inside server route handlers, only for the provider being called.
- **SSRF guard** (`src/lib/ssrf.ts`) — user-supplied base URLs must be HTTPS (HTTP allowed only for loopback, e.g. local Ollama); private/reserved ranges, link-local metadata endpoints and internal hostnames are rejected.
- **Routing** (`src/lib/routing.ts`) — wraps all provider calls: timeouts, abort-signal cancellation, retries with backoff for retryable errors, `Retry-After` handling.
- **Honest telemetry** — unknown models show no cost estimate; unreported token usage is shown as “not reported”; the usage dashboard never invents data.
- **Extensibility** — new tools, providers and agent capabilities plug into the adapter/registry layer; the schema (agents, executions, execution_events, suggestions, audit_logs) is already shaped for agentic workflows, tool use and structured outputs.

## Repository layout

```
src/app/(app)/        authenticated app (chat, agents, providers, usage, settings)
src/app/api/          route handlers (chat SSE, agent executions SSE, CRUD, usage, settings)
src/components/       client UI (chat view, composer, sidebar, markdown, ...)
src/lib/              server-only domain logic (routing, crypto, ssrf, adapters, i18n, ...)
supabase/migrations/  canonical database schema
tests/                vitest suite
```
