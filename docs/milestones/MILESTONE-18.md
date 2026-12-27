# Milestone 18 — Communication Part 2: Branch Channels + Direct Messages

**Status:** Complete
**Date:** 2026-12-27
**Migrations:** 1796400000005_create-dm-tables

## Objective

Second slice of the communication module: branch-scoped discussion channels
(reuse messages table with channel="branch:<id>") and private 1:1 direct
messages with a dedicated schema. Unread counts API included.

## Migration 1796400000005

4 new tables (RLS tenant-scoped):
- `conversations` — DM thread between two users. user_a_id < user_b_id
  (sorted pair) → unique index on (tenant_id, user_a_id, user_b_id) guarantees
  one thread per pair
- `direct_messages` — message rows in a conversation
- `conversation_reads` — (conversation_id, user_id, last_read_at) — unread count
- `channel_reads` — (tenant_id, user_id, channel, last_read_at) — unread for
  general + branch:<id> message channels

RLS: tenant-only (user privacy enforced in SQL WHERE clauses since
withTenantContext only sets app.tenant_id).

## API — extended /api/v1/chat

- `GET  /chat/conversations` — list user's DMs with other participant name,
  last message preview, unread count
- `POST /chat/conversations` — start/find conversation by `{userId}`. Sorts
  the pair so either party gets the same conversation
- `GET  /chat/conversations/:id/messages` — message list (participant check)
- `POST /chat/conversations/:id/messages` — send DM
- `POST /chat/conversations/:id/read` — mark read
- `POST /chat/channel/read` — mark general/branch channel read
- `GET  /chat/unread` — { announcements, general, dms } counts

Branch channels reuse the messages table with channel='branch:<branchId>' —
no schema change (messages.branch_id column was reserved in M17).

## Web — ChatPage extended

4 tabs: General Discussion / Branch Discussion / Direct Messages /
Announcements
- **Branch tab** — branch selector + MessagesTab with channel='branch:<id>'
- **DMs tab** — conversation list (with unread badge) + message pane
- Polling 5s on messages lists

## Verification

- 4 tabs visible
- Branch tab: pick branch, send message, appears
- DMs tab: works when 2+ users exist (start via API POST /chat/conversations)
- Announcements still functional
- Unread counts API returns 0s to fresh user

## Deferred

- UI to start a DM (pick user from dropdown) — API exists, UI button not built
- Sidebar unread badge (API exists: GET /chat/unread — not wired to UI yet)
- Real-time Socket.IO (still polling every 5s)
- Offline queue
- Group DM (3+ participants) — conversations schema is 2-user only
