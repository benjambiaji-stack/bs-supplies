# Milestone 2B — Schema Evolution

**Date completed:** 2026-11-20
**Status:** COMPLETE
**Database changes:** 9 new tables, 6 tables extended, 5 money columns widened, 24 permissions seeded, 11 RLS policies created (disabled)

---

## Objective

Extend the database from 7 tables to 16 tables, adding the structural foundation
for RBAc, sessions, audit, preferences, and multi-branch operations. All changes
are additive — no DROP TABLE, no DROP COLUMN, no data deletion.

---

## Confirmed decisions

1. **Option A approved:** RLS policies created but left DISABLED until 2C sets
   `app.tenant_ig` reliably on every request.
2. **Option A' approved:** 24 permission codes seeded in the migration using
   `ON CONFLICT (code) DO NOTHING` for idempotency.
3. **All 17 table changes approved** after review of the migration file.
4. **Migration reviewed in full** before execution.

---

## Migration file

`apps/api/migrations/1795184747466_milestone-2b-schema-evolution.js` (17,533 bytes)

### First attempt — rolled back cleanly

The initial version included `sale_items` in the "direct tenant_id" loop. This
failed with `column "tenant_id" does not exist` because `sale_items` inherits
tenancy through `sales.sale_id → sales.tenant_id`. The transaction rolled back
completely — zero tables created, zero migrations recorded. The `pgmigrations`
insert never ran.

### Second attempt — succeeded

Fix: `sale_items` policy rewritten to join through `sales`:

```sql
CREATE POLICY tenant_isolation ON sale_items
  USING (
    EXISTS (
      SELECT 1 FROM sales
      WHERE sales.id = sale_items.sale_id
        AND sales.tenant_id = current_setting('app.tenant_id', true)::uuid
    )
  );
```

`Migrations complete!` — all 9 new tables, 6 extended tables, 5 widened columns,
24 seeded permissions, 11 RLS policies, 1 pgmigrations row.

---

## New tables (9)

| Table | Purpose |
|-------|---------|
| `roles` | Per-tenant role definitions |
| `permissions` | Global permission catalog (24 codes) |
| `role_permissions` | Many-to-many: roles ↔ permissions |
| `user_roles` | Many-to-many: users ↔ roles |
| `user_sessions` | Refresh-token storage for 2C session management |
| `login_history` | Append-only login attempt log |
| `audit_logs` | Append-only action log (Part 23 of master prompt) |
| `user_preferences` | Per-user theme/font/language (Part 12) |
| `branches` | Multi-branch foundation (Part 5) |

## Tables extended (6)

| Table | New columns |
|-------|-------------|
| `tenants` | `tenant_code`, `currency`, `timezone`, `is_demo` |
| `users` | `branch_id`, `public_id`, `is_demo`, `last_login_at` |
| `categories` | `updated_at`, `public_id`, `is_active`, `is_demo` |
| `products` | `public_id`, `is_demo`, `barcode`, `brand`, `unit`, `min_stock_level`, `max_stock_level`, `wholesale_price`, `retail_price` |
| `sales` | `branch_id`, `public_id`, `is_demo`, `status`, `customer_name`, `customer_phone`, `discount_amount`, `tax_amount` |
| `sale_items` | `branch_id`, `public_id`, `discount_amount` |

## Money columns widened (5)

- `products.purchase_price` NUMERIC(12,2) → NUMERIC(14,2)
- `products.selling_price` NUMERIC(12,2) → NUMERIC(14,2)
- `sales.total_amount` NUMERIC(12,2) → NUMERIC(14,2)
- `sale_items.unit_price` NUMERIC(12,2) → NUMERIC(14,2)
- `sale_items.total_price` NUMERIC(12,2) → NUMERIC(14,2)

Metadata-only change. No data rewrite.

## Seed data

Seeded 24 permission codes into `permissions`:
audit:view, branches:manage, customers:edit, customers:view, employees:manage,
financials:view, messages:send, products:archive, products:create, products:edit,
products:view, purchases:create, purchases:view, reports:view, sales:cancel,
sales:create, sales:refund, sales:view, settings:manage, stock:add, stock:adjust,
stock:view, suppliers:edit, suppliers:view

## RLS policies (11 created, all DISABLED — Option A)

Policies exist on: audit_logs, branches, categories, products, role_permissions,
roles, sale_items, sales, user_preferences, user_roles, user_sessions.

`rowsecurity = false` on every table. 2C will `ENABLE ROW LEVEL SECURIT` once
the API's tenant-context code is verified.

---

## Verification results

| Check | Result |
|-------|--------|
| `pg_tables` count | 16 (7 original + 9 new) |
| All 9 new tables present | YES |
| Money precision | All 5 columns = 14,2 |
| `users` new columns | 4 added (barch_id, public_id, is_demo, last_login_at) |
| `permissions` count | 24 |
| RLS policies | 11 |
| Tables with RLS enabled | 0 (all disabled per Option A) |
| `pgmigrations` 2B row | 1 found |
| `tenants` row count | 0 (unchanged) |
| `users` row count | 0 (unchanged) |
| `products` row count | 0 (unchanged) |
| `sales` row count | 0 (unchanged) |

---

## Rollback

If ever needed (should never be needed once real data exists):

```
cd apps/api
npm run migrate:down
```

The `down` function reverses every step in reverse FK order. It would drop all
9 new tables, remove the added columns, and revert money precision from (14,2)
to (12,2). **Once real business data exists, the `down` migration MUST NOT be
run** — it would delete the data stored in the new columns.

---

## What Milestone 2C will do

Integration of the schema into the API:

1. Set `app.tenant_id` per request via `SET LOCAL` inside a transaction wrapper
2. Add refresh token generation, rotation, and revocation using `user_sessions`
3. Add `POST /auth/refresh` and `POST /auth/logout`
4. Populate `login_history` on every login attempt
5. Populate `audit_logs` for important actions via audit middleware
6. Create default roles per tenant when a tenant is created (using seeded permissions)
7. Wire `user_roles` into the auth middleware to resolve permissions from DB
8. Test tenant isolation with two test tenants
9. `ENABLE ROW LEVEL SECURITY` on every tenant-scoped table (one-line migration)
