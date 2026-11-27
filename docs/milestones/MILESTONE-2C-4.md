# Milestone 2C-4 — Enable Row Level Security

**Status:** Complete
**Date:** 2026-11-27
**Migration:** 1795598123724_milestone-2c-4-enable-rls

## Objective

Turn on the RLS policies created (but left disabled) in Milestone 2B, so tenant
isolation is enforced by PostgreSQL itself — not only by application WHERE
clauses. Every route that touches a tenant-scoped table must run inside
`withTenantContext(tenantId, fn)`.

## What changed

- `ENABLE ROW LEVEL SECURITY` (+ `FORCE`) on 11 tenant-scoped tables:
  roles, user_roles, user_sessions, audit_logs, branches, products,
  categories, sales, sale_items, role_permissions, user_preferences.
- Each table has policy `tenant_isolation`:
  `USING (tenant_id = current_setting('app.tenant_id', true)::uuid)`.
- Tenant context mechanism (from 2C-1) is now load-bearing:
  `set_config('app.tenant_id', $1, true)` inside a transaction.
- Routes touching tenant-scoped tables run inside `withTenantContext`.

## Tables intentionally WITHOUT RLS (5)

- `tenants` — the tenant registry itself (no tenant_id column)
- `users` — login lookup must work before tenant context is established
- `login_history` — written during login, before context exists
- `permissions` — global catalog, shared across all tenants
- `pgmigrations` — migration bookkeeping

## Verification

- `node scripts/check-rls.mjs` → 11 enabled / 5 disabled,
  cross-tenant read blocked (`tenant B cannot see tenant A rows`), PASS.
- `node scripts/verify-2c4-step1.mjs` → T1 login, T2 product create,
  T3 product list, T4 sale create, T5 report summary, T6 audit-logs endpoint
  all pass under RLS; cleanup succeeds inside tenant context; PASS.

## Gotchas captured

- RLS blocks `DELETE` too. Cleanup scripts must run inside
  `withTenantContext`, or they silently delete 0 rows and then fail on FK
  RESTRICT (e.g. `sales_user_id_fkey`).
- `db.js` default export is the pool; `query()` is pool-wide and does NOT
  inherit tenant context. Only the `q` passed to the `withTenantContext`
  callback inherits it.
- `env.js` requires `JWT_SECRET`; any module importing `db.js` transitively
  must load dotenv first. Prefer dynamic `await import(...)` after
  `dotenv.config()` in scripts.
