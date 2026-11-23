# Milestone 2C-3 — Audit Logging

**Date completed:** 2026-11-23
**Status:** COMPLETE
**Database changes:** ZERO schema. Row writes to `audit_logs` only.
**RLS state:** Still disabled (enabling is Milestone 2C-4)

---

## Objective

Populate the `audit_logs` table (created in 2B, previously unused) for every
important business action. Add an admin-only endpoint to query the trail.
This satisfies Part 23 of the master prompt: "Maintain an audit log for
important actions."

---

## Design decisions

**Explicit calls in route handlers, not an Express middleware.**
Middleware only sees `req` and `res` — it cannot distinguish a create from
an update, cannot read the created entity's `id`, and cannot capture
before/after state. Explicit calls have full context.

**Audit failure NEVER breaks the business operation.**
`logAudit` is wrapped in try/catch. If the audit INSERT fails, the error is
logged to stderr but the user's request continues. This means a transient
audit_logs failure does not turn a successful product creation into a 500.

**Sanitized entities only.**
Callers pass only safe fields to `after_data`. `registerUser` returns
`{ id, tenant_id, email, first_name, last_name, role }` — no password_hash.
Verified in test T4.

**Tenant isolation via JWT only.**
`tenant_id` for every audit row comes from `req.user.tenantId` (the verified
JWT claim). Never from request body, query params, or headers.

**Request correlation via request_id.**
A new `requestIdMiddleware` generates a UUID per request and exposes it as
`req.id` and the `X-Request-ID` response header. This ID is stored in
`audit_logs.request_id` and in every structured log line, so any audit row
can be traced back to the exact server logs for that request.

---

## Files created (3)

| Path | Purpose |
|------|---------|
| `apps/api/src/services/audit.service.js` | `logAudit({...})` — single INSERT with sanitization and try/catch |
| `apps/api/src/middleware/request-id.middleware.js` | Generates `req.id` (UUID), sets `X-Request-ID` header |
| `apps/api/src/routes/audit-logs.routes.js` | `GET /api/v1/audit-logs` — admin-only, filterable, paginated |

## Files modified (5)

| Path | Change |
|------|--------|
| `apps/api/src/routes/product.routes.js` | `logAudit('product.created')` after product insert |
| `apps/api/src/routes/sale.routes.js` | `logAudit('sale.created')` after sale creation |
| `apps/api/src/routes/auth.routes.js` | `logAudit('user.created')` after `/create-user` |
| `apps/api/src/app.js` | Mount `requestIdMiddleware` first; mount `audit-logs.routes.js` at `/api/v1/audit-logs` |
| `apps/api/src/utils/logger.js` | Include `requestId` in every structured log line |

## Files NOT modified

- `apps/api/src/services/auth.service.js` — audit calls in route, not service
- `apps/api/src/services/session.service.js` — writes `login_history`, not `audit_logs`
- `apps/api/src/middleware/auth.middleware.js` — unchanged
- Database schema — `audit_logs` already exists from 2B

---

## What gets audited in 2C-3

| Action | Entity type | Trigger |
|--------|-------------|---------|
| `product.created` | `product` | After successful `POST /api/v1/products` |
| `sale.created` | `sale` | After successful `POST /api/v1/sales` |
| `user.created` | `user` | After successful `POST /api/v1/auth/create-user` |

Future actions (`product.updated`, `sale.cancelled`, `sale.refunded`, `branch.created`, `settings.updated`) will add a `logAudit` call in their handlers when those routes are implemented in later milestones. The `logAudit` function already supports all of them without modification.

---

## The audit_logs row shape

    INSERT INTO audit_logs (
      tenant_id,       -- from req.user.tenantId
      user_id,         -- from req.user.userId
      action,          -- 'product.created'
      entity_type,     -- 'product'
      entity_id,       -- the created row's UUID
      before_data,     -- NULL for creates
      after_data,      -- JSONB with the created entity
      ip_address,      -- req.ip
      user_agent,      -- req.headers['user-agent']
      request_id       -- req.id from requestIdMiddleware
    )

---

## The GET /api/v1/audit-logs endpoint

- **Auth:** `requireAuth` + `requireRole('owner', 'admin')` — admin only
- **Tenant scoping:** `WHERE tenant_id = $1` derived from JWT, never from query
- **Filters:** `action`, `entity_type`, `entity_id`, `user_id`, `from`, `to`
- **Pagination:** `limit` (1–200, default 50), `offset` (default 0)
- **Ordering:** `created_at DESC, id DESC` — newest first, stable tiebreak
- **Response:** `{ status, data: [...], pagination: { total, limit, offset } }`

The `data` array includes the full audit row: `before_data`, `after_data`, `ip_address`, `user_agent`, `request_id`, `created_at`. All visible to the tenant's admins.

---

## Test results — all passed

`scripts/verify-2c3.mjs` ran 7 tests end-to-end:

| Test | Description | Result |
|------|-------------|--------|
| Setup | Created test tenant + owner user | PASS |
| T1 | `POST /auth/login` | 200, access token received |
| T2 | `POST /products` | 201, product id returned |
| T3 | `POST /sales` | 201, sale id returned |
| T4 | `POST /auth/create-user` | 201, new user id returned |
| T5 | Verify `audit_logs` has 3 rows with correct action/entity_id/after_data/before_data NULL/request_id | PASS |
| T6 | `GET /audit-logs` returns 200 with 3 rows, pagination.total=3 | PASS |
| T7 | Tenant B sees 0 rows (isolation) | PASS |
| Cleanup | All test rows deleted | PASS |

Final output: `ALL CHECKS PASS: true`

### Sample audit_logs rows from T5

| action | entity_type | has_after | before_null | request_id |
|--------|-------------|-----------|-------------|------------|
| product.created | product | true | true | 124348e1-4d30-4a85-98c7-0b15a6243777 |
| sale.created | sale | true | true | bd60d590-d526-4913-9fe2-7389cc75a6a2 |
| user.created | user | true | true | 3b610977-79de-4ed6-85a0-34a79850fd98 |

Every row has:
- Correct `action` and `entity_type`
- `entity_id` matching the created entity
- `after_data` captured (JSONB non-null)
- `before_data` NULL (correct for create)
- Unique `request_id` per row (requestIdMiddleware works)

---

## Known limitations

- Audit rows for create operations only. Update/delete audit will come when those routes exist (Milestone 5 and later).
- `before_data` is always NULL in 2C-3 because no update endpoint exists yet. Schema supports it; future handlers pass the pre-fetched state.
- Audit write is in a separate transaction from the business write for products/sales/create-user. A crash between the two commits could leave the business row committed without its audit row. Probability is low; a future refactor to `withTenantContext` for these routes will wrap both in one transaction.
- Session `login_history` and `audit_logs` are separate tables with separate purposes. `login_history` records authentication events. `audit_logs` records business actions. Both are needed.
- Rate limiters on `/audit-logs` inherit the general `/api/v1` limit (300/min). A stricter limit can be added if a specific business need arises.

---

## Rollback

Delete the three new files, revert the five modified files to commit `1345247` (Milestone 2C-2 close).

    git checkout 1345247 -- apps/api/src/routes/product.routes.js apps/api/src/routes/sale.routes.js apps/api/src/routes/auth.routes.js apps/api/src/app.js apps/api/src/utils/logger.js
    git rm apps/api/src/services/audit.service.js apps/api/src/middleware/request-id.middleware.js apps/api/src/routes/audit-logs.routes.js

No database rollback needed (2C-3 wrote no persistent business data — only audit rows, which the rollback leaves in place harmlessly).

---

## What Milestone 2C-4 will do

Enable Row Level Security on every tenant-scoped table:

1. First, refactor `sale.routes.js` and `auth.routes.js` to use `withTenantContext` so every DB query inside them inherits `app.tenant_id`
2. Add `requireSessionActive` middleware that checks `user_sessions.revoked_at IS NULL` on every authenticated request (zero-window revocation)
3. Comprehensive test: two tenants, prove isolation across ALL routes
4. Run **one new migration** that runs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on each of the 11 tenant-scoped tables
5. Verify existing tests still pass

**2C-4 is the final sub-milestone of 2C.** After it, the backend is production-hardened and we move on to building business features (products, inventory, POS, etc.) in later milestones.

---

*End of Milestone 2C-3.*
