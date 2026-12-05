# Phase 1 SM3 — Monitoring + health check

**Status:** Complete
**Date:** 2026-12-05

## Objective
Add error tracking hooks (Sentry) and enrich the health endpoint so uptime
monitors can verify the DB connection.

## API
- `config/sentry.js`: `initSentry(app)` reads `SENTRY_DSN` from env, no-op
  if unset. Strips cookies from captured events (refresh tokens never leave
  the server). `captureException(err, ctx)` used only for 5xx.
- `error.middleware.js`: now calls `captureException` for any status >= 500,
  passes `requestId`, `userId`, `tenantId`. Console logger still emits full
  error line with `requestId`.
- `app.js`: calls `initSentry(app)` at startup. `/api/v1/health` returns:
  status, message, uptimeSeconds, environment, db (up/down), version. Response
  is 503 if DB is down.

## Web
- `lib/sentry.js`: `initSentry()` reads `VITE_SENTRY_DSN`, no-op if blank.
- `main.jsx`: wraps app in `Sentry.ErrorBoundary` with a red fallback UI.
- `apps/web/.env.example` documents `VITE_SENTRY_DSN=` (optional).

## Verification
- GET /api/v1/health returns uptimeSeconds and db status
- Errors still appear in structured JSON logs when Sentry disabled

## Deferred
- Uptime monitor (BetterStack / UptimeRobot free tier) pointed at /health
- Alert routing (email/Slack)
- Sentry release tagging
