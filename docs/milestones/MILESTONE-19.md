# Milestone 19 — Start-DM UI + Sidebar unread badge

**Status:** Complete
**Date:** 2026-12-27
**Migrations:** none

## Objective

Complete the DM UI: pick a user to start a conversation (previously only
existing conversations were accessible). Plus a polling sidebar unread badge
so users see new activity without opening Chat.

## API

New: `GET /api/v1/chat/users` — list of active users in the tenant (excluding
self). Used only by the DM picker — returns id, name, email. Available to any
authenticated user (not admin-only).

## Web

- `ChatPage.jsx` — DmsTab:
  - `+ New message` button above the conversation list
  - Picker modal: user list → click → `POST /chat/conversations` → selects
    the new conversation immediately
- `UnreadContext.jsx` (new) — polls `GET /chat/unread` every 15s; totals
  announcements + general + dms → sidebar badge value
- `main.jsx` — wrap App with UnreadProvider (inside AuthProvider)
- `Sidebar.jsx` — Chat nav item shows red badge with total when > 0
- i18n: `chat.newMessage`, `chat.noUsers` in en + sw

## Rewrite note

ChatPage.jsx had to be rewritten whole — the previous session's `.Replace`
only inserted the picker state (pickerOpen) but the JSX button was lost to
whitespace mismatch. This is why a partial `.Replace` of JSX files is unsafe.

## Verification

- /chat → DMs tab → `+ New message` button visible
- Click → picker opens → pick a user → conversation opens and is selected
- Send a message → appears; other user's inbox (another browser) shows unread
  count in sidebar badge
- Sidebar Chat badge shows total unread
- F5 × 10 — auth still solid

## Deferred

- Real-time Socket.IO (still polling 5s for messages, 15s for unread)
- Offline queue (IndexedDB + sync)
- Group DM (2-user schema)
