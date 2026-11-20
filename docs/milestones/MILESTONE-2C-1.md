# Milestone 2C-1 — Tenant Context Mechanism

**Date completed:** 2026-11-20
**Status:** COMPLETE
**Database changes:** ZERO
**RLS state:** Still disabled (enabling is Milestone 2C-4)

---

## Objective

Build the mechanism that lets the API tell PostgreSQL which tenant a
request belongs to, so that when Row Level Security is finally enabled in
2C-4, every query is correctly isolated to the right tenant. This mechanism
must be proof against connection-pool leaks — a common failure mode where
`SET` on a pooled connection contaminates the next request.

---

## The solution

`withTenantContext(tenantId, fn)`:

1. Checks out a single pooled connection
2. `BEGIN`s a transaction
3. Calls `set_config('app.tenant_id', tenantId, true)` -- parameterized and
   transaction-scoped, exactly like `SET LOCAL` but safe from SQL injection
4. Runs the user-supplied `fn(q)` where `q` uses the same connection
5. `COMMIT`s or `ROLLBACK`s
6. Returns the connection to the pool

PostgreSQL clears `set_config(..., true)` automatically when the
transaction ends, so there is no way for one request to leak its tenant
context to the next request through the pool.

---

## Why `set_config` and not `SET LOCAL`

`SET LOCAL app.tenant_id = $1` **fails with a syntax error** — PostgreSQL's
`SET` statement does not accept query parameters. `set_config(name, value,
is_local)` is the parameterizable, transaction-scoped equivalent. This was
caught during testing and corrected.

---

## Files created (3)

| Path | Purpose |
|------|---------|
| `apps/api/src/config/tenant-db.js` | `withTenantContext(tenantId, fn)f helper |
| `apps/api/src/utils/tenant-info.js` | `getCurrentTenantId(req)f guard |
| `apps/api/src/middleware/tenant-context.middleware.js` | `withTenantCtx` and `attachTenantContext` middlewares |

## Files modified (2)

| Path | Change |
|------|--------|
| `apps/api/src/config/db.js` | Added `queryOnClient(client, text, params) en export (for future use) |
| `apps/api/src/routes/product.routes.js` | Converted `GET /` to use `req.runWithTenant` |
| `package.json` (root) | Added `db:verify-2c1` script (optional) |

## Files NOT modified

- `apps/api/src/routes/sale.routes.js` — deliberately unchanged in 2C-1 because
  `createSale` already manages its own transaction (`FOR UPDATE``row locks).
  Wrapping that in another `withTenantContext` transaction would create nested
  transactions, which is not what PostgreSQL supports. This route will be
  refactored in 2C-4 when RLS is enabled — one clean refactor.
- `apps/api/src/repositories/product.repository.js` — `createProduct` and
  `getProductsByTenant` remain untouched. `GET /products` now inlines its query
  inside `req.runWithTenant`. Repository-level tenant context migration is
  planned for 2C-2/2C-3.

---

## Test results

All tests passed against the running API and live PostgreSQL 18.6.

### `verify-2c1.mjs` — definitive proof

| Test | Check | Result |
|------|-------|-------|
| T1 | `withTenantContext(A, fn)` sees `app.tenant_id = A` | ✅ |
| T1 | `withTenantContext(B, fn)` sees `app.tenant_id = B` | ✅ |
| T2 | Outside any context, `app.tenant_id` is empty | ✅ `ctx = ""` |
| T3 | Two concurrent contexts do not leak | ✅ A != B |
| T4 | Throw inside `fn` propagates error + rolls back + clears context | ✅ |
| — | **ALL CHECKS PASS: true** | ✅ |

### API integration

| Test | Result |
|------|--------|
| `GET /api/v1/health` | ✅ `{ status: "success" }` |
| `GET /api/v1/products` with valid JWT | ✅ 200, empty array |
| Frontend (green health card) | ✅ still works |

### Database

| Check | Result |
|-------|--------|
| `pg_tables` count | 16 (unchanged) |
| `pgmkations` count | 4 (unchanged) |
| `permissions` count | 24 (unchanged) |
| RLS state | Disabled on all tables (unchanged) |
| Business rows | 0 (unchanged) |

---

## Confirmed requirements from Milestone 2A
The 2A message specifically asked us to:

> "verify that database connection pooling cannot accidentally reuse another
> request's tenant context."

**Proven** by Test T2 (`ctx = ""` outside any transaction) and Test T3
(concurrent A and E do not cross-contaminate). The mechanism is safe.

---

## Known limitations

- Only `GET /api/v1/products` uses the tenant context in 2C-1. Every other
  route still uses the pool-wide `query()` helper. This is fine because RLS
  is not enabled yet. Converting routes to use `withTenantContext` is a
  stepwise process that will complete before 2C-4 enables RLS.
- `POST /api/v1/sales` is untouched. The `createSale` function uses its own
  transaction for row-level locking. Refactoring it to nest inside
  `withTenantContext` will happen in 2C-4, alongside RLS enablement.
- Parameterized `set_config` on `app.tenant_id` is untested against custom
  PostgreSQL build variants that might restrict custom GUC names. It works
  correctly on the current 18.6 build.

---

## Rollback

Delete the three new files, revert the two modified files to the state at
commit `8509da5` (Milestone 2B close), and the project returns to baseline.
The database was never touched.

```powershell
git checkout 8509da5 -- apps/api/src/config/db.js apps/api/src/routes/product.routes.js
```
