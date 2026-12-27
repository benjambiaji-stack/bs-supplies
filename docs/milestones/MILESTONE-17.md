# Milestone 17 — Communication Part 1: Announcements + General Discussion

**Status:** Complete
**Date:** 2026-12-27
**Migrations:** 1796400000004_create-communication-tables

## Objective

First slice of the communication module: admin broadcast announcements + shared
general discussion room. Polling-based refresh (5s) — real-time Socket.IO comes
in a later milestone.

## Migration 1796400000004

New tables (all RLS-enabled + forced):
- `announcements` — title, body, is_pinned, author_id, tenant_id
- `announcement_reads` — (announcement_id, user_id) — tracks who has read each
- `messages` — body, channel, branch_id (nullable, reserved for branch-chat),
  author_id, tenant_id

## API — `routes/chat.routes.js` mounted at `/api/v1/chat`

- `GET  /chat/announcements` — list with author name, read_count, is_read for
  current user. Pinned first, then newest.
- `POST /chat/announcements` — admin only. Creates + audit `announcement.created`.
- `POST /chat/announcements/:id/read` — inserts into announcement_reads
  (idempotent via ON CONFLICT DO NOTHING).
- `GET  /chat/messages?channel=general` — list of messages for a channel,
  newest 200, with author name + email
- `POST /chat/messages` — any authenticated user. Channel defaults to 'general'.

## Web — `pages/ChatPage.jsx`

Two tabs:
- **General Discussion** — message list (polled every 5s) + composer
- **Announcements** — list with read/unread indicator, "Mark read" button,
  admin "New announcement" modal

Sidebar: Chat entry (MessageSquare icon) below Stock.
i18n: `chat.*` block + `nav.chat` in en + sw.

## Verification

- Chat page loads, both tabs work
- Announcement create → appears with blue unread border → mark-read → grey
- Message send → appears; two-tab test shows other tab picks up within 5s
- Polling confirmed via `refetchInterval: 5000`

## Notes / gotchas

- Polling pauses when browser tab is backgrounded (React Query default) —
  intentional, saves API calls
- Announcement read counts aggregate in the list query via subquery — no
  separate read-count table
- `messages.branch_id` column added now (nullable) so branch-scoped chat in
  Milestone 18 needs no schema change

## Next — Communication Part 2

- Branch Discussions (reuse messages table with `channel = 'branch:' + branch_id`)
- Private Messaging (new `conversations` + `direct_messages` tables)
- Notifications (in-app badges via unread count)
- Socket.IO real-time upgrade (replaces the 5s polling)
- Offline queue (IndexedDB + sync on reconnect)
