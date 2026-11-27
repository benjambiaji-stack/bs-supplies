# Milestone 3 — Frontend Shell + Authentication UI

**Status:** Complete
**Date:** 2026-11-27

## Objective

Build the React application shell and wire it to the existing API authentication
flow. No business features. Auth UI only.

## Stack added

- react-router-dom (protected routes)
- @tanstack/react-query (server state — provider mounted, no queries yet)
- lucide-react (icons)
- react-i18next + i18next (en + sw)

## Files created (apps/web/src)

- lib/api.js — fetch wrapper: in-memory access token, 401 -> refresh -> retry,
  credentials: 'include' so the HttpOnly refresh cookie travels.
- context/AuthContext.jsx — boot refresh, login, logout; user object from
  /tenants/me.
- components/ProtectedRoute.jsx
- components/layout/AppShell.jsx, Sidebar.jsx, Topbar.jsx
- pages/LoginPage.jsx, DashboardPage.jsx
- i18n/index.js, i18n/locales/en.json, i18n/locales/sw.json

## Files modified

- src/main.jsx — Router + QueryClient + I18n + Auth providers
- src/App.jsx — routes: /login (public), /dashboard (protected shell)
- src/index.css — Tailwind + CSS var --font-sans
- tailwind.config.js — fontFamily.sans from CSS var

## Verification (manual, in browser)

1. http://localhost:5173/ -> redirects to /login (no token, no refresh cookie)
2. Login with seed tenant/user -> navigates to /dashboard, sidebar + topbar render
3. F5 -> still on /dashboard (AuthProvider boot: refresh cookie -> new access
   token -> /tenants/me succeeds)
4. Sign out -> back to /login, refresh cookie cleared server-side

API path also verified directly:
- POST http://localhost:4000/api/v1/auth/login (valid creds) -> 200 success
- POST http://localhost:5173/api/v1/auth/login (same body via Vite proxy) -> 200

## Access token strategy

Access token lives in module-level variable in lib/api.js — never localStorage,
never a readable cookie. Refresh token is HttpOnly SameSite=Strict, set by the
API and never touched by JS.

## Deferred

- Slug/business-code -> tenantId lookup (current login asks for the UUID)
- Language switcher UI (i18n initialized, switcher not exposed)
- Custom font bundling (CSS var is in place)
- Business pages (products, POS, reports) — Milestone 5+
