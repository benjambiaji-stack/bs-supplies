# Milestone 8 — Audit log viewer + Settings

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Objective

Expose the existing audit-log endpoint in the UI, and add a settings page for
language and font (both persisted locally). No API changes — `GET /audit-logs`
already supports action / entity_type / entity_id / user_id / from / to filters
and pagination (limit, offset).

## Web changes

- `pages/AuditLogsPage.jsx` — table + filter selects (action, entity_type) +
  pagination (50/page). Click row opens a detail drawer showing before_data and
  after_data as pretty JSON.
- `pages/SettingsPage.jsx` — language switcher (en / sw, writes localStorage
  and calls i18n.changeLanguage), font picker (system / serif / mono, sets
  --font-sans on <html>), and a read-only About block (app, version, tenant id
  from /tenants/me, current role from auth context).
- `App.jsx` — `/audit`, `/settings` routes
- `Sidebar.jsx` — Audit + Settings enabled
- i18n: `audit.*` and `settings.*` blocks in en + sw

## Verification

Browser:
- /audit lists rows, filters narrow, clicking a row opens JSON drawer
- /settings language toggle retranslates live; font buttons change the UI font
- About shows tenant id + role

## Deferred

- Persisting language / font choice to `user_preferences` (table exists, RLS on;
  needs a small API route) — currently localStorage only
- Date range picker for audit (from / to supported by API but no UI yet)
- CSV export of audit logs
