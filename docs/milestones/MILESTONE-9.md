# Milestone 9 — Tenant signup + preference persistence

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Objective

Close two gaps: self-service business signup, and server-side persistence of
per-user language / font preferences (previously localStorage only).

## API changes

New:
- `POST /api/v1/auth/signup` — creates tenant + owner user + auto-login in one
  call. Gated by `X-Tenant-Request-Key` header compared against
  `process.env.TENANT_REQUEST_KEY`. Returns `{ token, user, tenant }` and sets
  the HttpOnly refresh cookie.
- `GET  /api/v1/user-preferences` — current user's language + fontFamily, or
  defaults (`en` / `Inter`)
- `PUT  /api/v1/user-preferences` — upsert language and/or fontFamily;
  COALESCE keeps untouched fields

Mount: `app.js` adds `app.use('/api/v1/user-preferences', preferencesRoutes)`.

## Web changes

- `pages/SignupPage.jsx` — 6-field form (business name, first, last, email,
  password, request key). On success, stores access token and hard-navigates
  to /dashboard.
- `App.jsx` — `/signup` public route
- `LoginPage.jsx` — link to /signup
- `AuthContext.jsx` — after boot `/tenants/me`, fetches `/user-preferences`
  and applies language via i18n.changeLanguage
- `SettingsPage.jsx` — language + font changes now PUT to /user-preferences
  (fire-and-forget catch), so prefs persist across devices and re-logins
- i18n: `signup.*` block in en + sw

## Bug fixed during this milestone

`auth.routes.js` originally compared the request key against
`env.TENANT_REQUEST_KEY`, but `TENANT_REQUEST_KEY` is not in the validated
`env.js` schema — so `env.TENANT_REQUEST_KEY` was `undefined` and every
signup 403'd. Fixed by comparing against `process.env.TENANT_REQUEST_KEY`
directly. `tenant.routes.js` already used `process.env` and was unaffected.

## Verification

API:
- POST /auth/signup with valid request key -> 201, returns token + user + tenant
- GET /user-preferences -> `{language:'en', fontFamily:'Inter'}` (defaults)
- PUT /user-preferences `{language:'sw', fontFamily:'serif'}` -> persisted
- GET again -> same values
- psql (with SET app.tenant_id) confirms row exists in user_preferences

Browser:
- /signup creates business, lands on /dashboard logged in as owner
- /settings: language switch to Swahili persists across Ctrl+Shift+R
- Font switch to Serif persists across refresh
- Sign out / sign in -> language + font restored from API

## Notes

- RLS hides user_preferences from raw `psql` unless `app.tenant_id` is set.
  Plain `psql ... SELECT * FROM user_preferences` shows 0 rows even when the
  data is present — use `SET app.tenant_id = '<uuid>';` first to inspect.
- Font family stores the friendly key (`system`/`serif`/`mono`) rather than
  the CSS string; FONTS map lives on the client.

## Deferred

- Email verification on signup
- Signup rate limiting beyond the shared authLimiter (20/min)
- Additional prefs columns (theme, font_size, accent_color) — schema has them,
  UI does not expose them yet
