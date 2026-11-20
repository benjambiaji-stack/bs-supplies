# Milestone 2A — Security Lockdown

**Date completed:** 2026-11-20
**Status:** COMPLETE ✅
**Database changes:** ZERO

---

## Objective

Harden the existing API's security perimeter before adding any new functionality
in Milestone 2B (schema) and 2C (integration). Address 12 security problems
identified in the codebase audit, all without touching a single database table,
row, or migration.

---

## Confirmed decisions

1. **S4-B approved:** Login requires `{ email, password, tenantId }` — tenantId is
   a UUID. No `tenantCode` slug in 2A. Slug deferred to 2B.
2. **S5 skipped in 2A:** No `/refresh`, no `/logout`, no in-memory sessions. Refresh
   and logout will be implemented properly in 2B with the `user_sessions` table,
   and wired into the client in 2C.
3. **No test user inserted:** Test T4 explicitly marked "cannot test without an
   existing test user in the currently-empty users table." No DB writes performed.

---

## Files created (5)

| Path | Purpose |
|------|---------|
| `apps/api/src/config/env.js` | Centralized, fail-fast env validation. Enforces `JWT_SECRET` ≥ 32 chars. |
| `apps/api/src/utils/logger.js` | Structured JSON-line logger + `requestLogger` middleware |
| `apps/api/src/utils/cors.js` | CORS allow-list built from `CORS_ORIGINS` env var |
| `apps/api/src/middleware/error.middleware.js` | Centralized error handler (hides stacks in production) + `notFoundHandler` |
| `apps/api/src/middleware/rate-limit.middleware.js` | Four targeted rate limiters |

## Files modified (9)

| Path | Change |
|------|--------|
| `apps/api/src/app.js` | Helmet + CSP, CORS, JSON limit 1MB, structured logging, rate limiters, error handlers |
| `apps/api/src/server.js` | Uses `env.API_PORT`, removes Unicode emojis that mangled on Windows console |
| `apps/api/src/config/db.js` | Uses `env.js` for credentials |
| `apps/api/src/middleware/auth.middleware.js` | Uses `env.JWT_SECRET` (no fallback) |
| `apps/api/src/middleware/role.middleware.js` | `ADMIN_ROLES = ['owner', 'admin']`, added `requireRole(...)` helper |
| `apps/api/src/services/auth.service.js` | Login scoped by `tenant_id` (S4 fix); no JWT fallback; role default 'owner' |
| `apps/api/src/routes/auth.routes.js` | `/register` removed (S2 fix); `/login` requires tenantId; `/create-user` requires admin |
| `apps/api/src/routes/tenant.routes.js` | `POST /tenants` requires `X-Tenant-Request-Key` header (S3 fix) |
| `packages/shared/src/schemas.js` | `HealthResponseSchema.status` now `'success'` (matches actual API) |

## Files updated (4)

| Path | Change |
|------|--------|
| `apps/api/package.json` | Added `express-rate-limit@^7.4.1` |
| `package.json` (root) | Added `express-rate-limit@^7.4.1` |
| `apps/api/.env` | Appended `JWT_SECRET`, `ACCESS_TOKEN_TTL`, `CORS_ORIGINS`, `TENANT_REQUEST_KEY` |
| `apps/api/.env.example` | Rewritten with placeholders only, no secrets |

---

## Security issues addressed

| ID | Problem | Fix | Test |
|----|---------|-----|------|
| S1 | JWT secret fallback | `env.js` requires 32+ char `JWT_SECRET` at startup | T1 |
| S2 | Open `/auth/register` | Route removed; user creation admin-only via `/create-user` | T2 |
| S3 | Public `/tenants` | Requires `X-Tenant-Request-Key` header | Passed structurally; needs full test in 2C |
| S4 | Login not tenant-scoped | `WHERE tenant_id = $1 AND email = $2` | T5 (partial; full test deferred to 2C) |
| S5 | No logout/refresh | **Deferred to 2B** per user decision | N/A |
| S6 | Role naming inconsistent | Canonical list documented; `requireAdmin` accepts `owner`/`admin` | Manual code review |
| S7 | No rate limit | 5/min login, 20/min auth, 3/hr tenants, 300/min API | T6 |
| S8 | Wide-open CORS | Allow-list from env var | T7 + T8 |
| S9 | Permissive CSP | Explicit CSP directives in helmet | Runtime browser test (T12) |
| S10 | No body size limit | `express.json({ limit: '1mb' })` | T9 |
| S11 | No error handler, stack leak | Centralized handler; hides stacks in production | T10 |
| S12 | Only console.log | JSON-line structured logger | T11 |

---

## Test results

| Test | Command | Result |
|------|---------|--------|
| T0 | Verify all 5 new files exist | ✅ 5 × OK |
| T1 | API without `JWT_SECRET` | ✅ Refuses: `Error: Environment variable JWT_SECRET is required but not set.` |
| T2 | `POST /auth/register` | ✅ 404 Route not found |
| T3 | `GET /health` | ✅ `{ status: "success", message: "API is running" }` |
| T4 | Create test user | ⏭ SKIPPED — no user exists; no DB writes |
| T5 | Login with malformed tenantId | ✅ 400 Validation failed |
| T6 | 6 login attempts | ✅ 429 on 5th+ attempt |
| T7 | CORS blocks `evil.com` | ✅ No `Access-Control-Allow-Origin` header |
| T8 | CORS allows `localhost:5173` | ✅ Header present with correct value |
| T9 | 2 MB body | ✅ 413 `request entity too large` |
| T10 | Unknown route | ✅ 404 `Route not found` |
| T11 | Structured logs | ✅ JSON-line format confirmed |
| T12 | Frontend still works | ✅ Green card "API health: success" |
| T13 | DB unchanged | ✅ `NO DIFFERENCES - database unchanged` |

---

## Verification approach — PowerShell 5.1 compatibility

Two patterns established for future milestones:

1. **Header inspection** (CORS, cookies): use `[System.Net.HttpWebRequest]` directly.
   `Invoke-WebRequest -SkipHttpErrorCheck` does not exist in PowerShell 5.1.
2. **Status + body inspection** (4xx errors): use `Invoke-RestMethod -ErrorAction Stop`
   and read `$_.ErrorDetails.Message` — reliable in PowerShell 5.1.

---

## Known limitations (documented, not fixed in 2A)

- **`POST /tenants`** rate limit (3/hr/IP) works, but the `X-Tenant-Request-Key` header
  check occurs after body parsing. For oversized requests, 413 fires first. Not a
  security issue — noted for completeness.
- **Rate limit state is per-process.** Restart resets limits. Fine for development.
  Production may need Redis. Deferred to a later milestone.
- **Role naming:** `requireAdmin` accepts `owner` and `admin`, but no user currently
  has either role (users table is empty). Test T4 skipped. First owner provisioned
  in Milestone 2C.
- **413 errors log as `level: error`** because they surface through the error handler
  rather than the request logger. Cosmetic only; not a security concern.
- **`JWT_SECRET` in `.env` is a dev placeholder.** Must be replaced with a strong
  random value before production deploy.

---

## Rollback

1. `git checkout -- apps/api/src/ packages/shared/src/ apps/api/package.json package.json apps/api/.env.example`
2. `git clean -f apps/api/src/config/env.js apps/api/src/utils/ apps/api/src/middleware/error.middleware.js apps/api/src/middleware/rate-limit.middleware.js`
3. `npm install` — removes `express-rate-limit`
4. `npm run db:diagnose` — confirms DB unchanged
5. `git status` — confirms return to `3f60228`

**No database restore needed. No data can be lost by 2A.**

---

## What Milestone 2B will do (when approved)

Read-only first, then propose (not execute):

1. Add `roles`, `permissions`, `user_roles`, `role_permissions`
2. Add `user_sessions`, `login_history`, `audit_logs`, `user_preferences`
3. Add `branches` table and `branch_id` columns where appropriate
4. Add `public_id UUID` on user-facing entities (optional — UUID PKs already protect enumeration)
5. Add `is_demo BOOLEAN` on business tables
6. Add `tenant_code` slug on `tenants` (enables friendlier login)
7. Widen money columns from `NUMERIC(12,2)` to `NUMERIC(14,2)`
8. RLS policies on all tenant-scoped tables

**Presented as a numbered SQL plan for approval. No migration runs until "execute".**

---

*End of Milestone 2A.*