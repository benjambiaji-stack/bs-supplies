# Milestone 4 — User Management UI

**Status:** Complete
**Date:** 2026-11-27

## Objective

Expose the existing tenant-scoped user administration on the API through the
web app: list users, create a user. Admin-only. No new tables, no migration.

## API change (1 route)

- `GET /api/v1/auth/users` — `requireAuth` + `requireAdmin`, tenant-scoped via
  `withTenantContext`. Returns id, email, firstName, lastName, role, isActive,
  createdAt. Audit not required for a read.
- `POST /api/v1/auth/create-user` already existed (2C-3) — now consumed by UI.

## Web changes

- `pages/UsersPage.jsx` — TanStack Query list + create-user modal. Role select
  with all six roles. Errors surfaced inline.
- `App.jsx` — `/users` route inside protected shell.
- `components/layout/Sidebar.jsx` — Users item enabled with `Users` icon.
- i18n: `nav.users` + `users.*` block in en.json and sw.json.

## Access token payload (confirmed)

JWT carries `userId`, `tenantId`, `role`, `sessionId`.
`requireAdmin` reads `req.user.role` — so role is enforced server-side, not
only by hiding the sidebar item. Non-admins calling `/auth/users` get 403.

## Verification

- Login as seed owner -> `/users` shows tenant users
- Create seller -> row appears, `user.created` audit row written
- Non-admin login -> `/users` fetch returns 403 (page shows error, no data)

## Deferred

- Deactivate / reactivate user (needs PATCH route + audit event)
- Password reset flow
- Pagination (fine at tenant scale for now)
