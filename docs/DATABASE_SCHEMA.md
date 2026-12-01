# Aurora AI Agent Workspace — Relational Database Schema

## Overview

Aurora uses **Supabase PostgreSQL 17** with strict **Row Level Security (RLS)** across all 17 relational tables and private user-scoped object storage (`workspace-files`).

## Tables

| Table | Primary Key | Purpose | RLS Policy |
| --- | --- | --- | --- |
| `profiles` | `id` (`auth.users.id`) | User identity, display name, avatar, preferred locale (`en` / `fa`) | Own profile read/write |
| `workspaces` | `id` (UUID) | Multi-workspace isolation, default provider/model, workspace settings | `is_workspace_member(id)` |
| `workspace_members` | `(workspace_id, user_id)` | Role-based membership (`owner`, `admin`, `member`) | Member read; owner manage |
| `conversations` | `id` (UUID) | Workspace-scoped chat threads with pin, archive, and assigned agent | `is_workspace_member(workspace_id)` |
| `messages` | `id` (UUID) | Incremental streaming & completed messages, token metadata, edit timestamps | Scoped via parent conversation's workspace |
| `providers` | `id` (UUID) | User-configured AI provider endpoints, headers, org/project IDs, health status | `auth.uid() = user_id` |
| `provider_credentials` | `provider_id` (UUID) | AES-256-GCM encrypted API keys (`ciphertext`, `iv`, `auth_tag`, `key_version`, `key_hint`) | **`USING (false)` — Strictly server-side `service_role` only** |
| `models` | `id` (UUID) | Discovered and custom models per provider, context window, capabilities, free/enabled flags | Owned via parent `providers.user_id` |
| `agents` | `id` (UUID) | Custom AI agents with system instructions, model parameters, memory mode, knowledge & permissions | `auth.uid() = user_id` |
| `agent_tools` | `id` (UUID) | Normalized tool bindings (`tool_key`, `config`, `is_enabled`) per agent | Owned via parent `agents.user_id` |
| `agent_executions` | `id` (UUID) | Structured 10-stage agent task executions (`queued` → `completed` / `failed` / `cancelled`) | `auth.uid() = user_id` |
| `execution_events` | `id` (UUID) | Ordered (`(execution_id, seq)`) lifecycle events, tool calls, tool results, and logs | Owned via parent `agent_executions.user_id` |
| `files` | `id` (UUID) | Uploaded document & image metadata + parsed `extracted_text` | `auth.uid() = user_id` |
| `suggestions` | `id` (UUID) | Context-aware actionable next-step suggestions (`shown`, `accepted`, `dismissed`) | `auth.uid() = user_id` |
| `usage_records` | `id` (UUID) | Per-request token usage, latency (`duration_ms`), status, and transparent cost tracking | `auth.uid() = user_id` |
| `user_settings` | `user_id` (UUID) | Theme (`dark`/`light`), locale (`en`/`fa`), sidebar collapse state, global default model | `auth.uid() = user_id` |
| `audit_logs` | `id` (BIGINT) | Immutable security audit trail for credential changes, provider deletions, and sensitive actions | Read own logs; server-side insert |
