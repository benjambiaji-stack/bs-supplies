# Milestone 12 — Role-permission enforcement + UI

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Objective

Make the roles / permissions / role_permissions tables actually do something.
Before this milestone they were seeded but nothing read them for authz —
requireAdmin/requireRole checked `users.role` (varchar) only.

Scope ran in "parallel" mode: existing `users.role` gate stays, and a new
`requirePermission(code)` runs alongside for granular checks.

## Seed

`scripts/seed-roles.mjs` (idempotent) creates 6 system roles per tenant
(owner, admin, manager, seller, storekeeper, accountant) and grants:

- owner, admin: all 24 permissions
- manager: products:view/create/edit/archive, sales:view/create/cancel,
  stock:view/add/adjust, reports:view, branches:manage, audit:view,
  customers:view/edit, suppliers:view
- seller: products:view, sales:create, sales:view, customers:view
- storekeeper: products:view/create/edit, stock:view/add/adjust,
  purchases:view/create, suppliers:view/edit
- accountant: financials:view, reports:view, sales:view, purchases:view,
  suppliers:view

Ran against all existing tenants (4). New signups (M9) do NOT yet seed roles
— deferred.

## API

New:
- `requirePermission(code)` in `middleware/role.middleware.js` — resolves
  role → role_permissions via withTenantContext. Owner bypasses (always all).
  Returns 403 `Missing permission: <code>` when denied.
- `routes/role.routes.js` mounted at `/api/v1/roles`:
  - `GET /` — roles + permissions + current grants for tenant (admin-only)
  - `PUT /:id/permissions` — replace role permission set. DELETE + re-INSERT
    inside one transaction. Audited as `role.permissions_updated` with
    before/after codes.

Applied requirePermission as proof on:
- `product.routes.js` POST → `products:create`
- `branch.routes.js` POST → `branches:manage`

Both routes keep the existing requireAdmin gate first; permission is the
second gate.

## Web

- `pages/RolesPage.jsx` — left panel role list (system roles first), right
  panel 24-permission checkbox matrix. Owner read-only (all checked, disabled).
  Save button puts `{codes: [...]}` to `/roles/:id/permissions`. Draft state
  per role in component, invalidates query on success.
- `App.jsx` — `/roles` route
- `Sidebar.jsx` — Roles entry (Shield icon) after Branches
- i18n: `roles.*` block + `nav.roles` in en + sw

## Verification

Browser:
- /roles loads: 6 roles left, 24 checkboxes right
- Owner shows all checked + disabled
- Seller shows 4 checked
- Toggling + Save works, reload persists

API (planned, executed via UI):
- PUT /roles/:id/permissions sets grants inside tenant context
- audit_logs gets `role.permissions_updated`

## Known issues fixed during the run

- `Add-Content` + `Replace` blocks were applied twice (batch pasted twice),
  duplicating `requirePermission` in `role.middleware.js`, `roleRoutes` in
  `app.js`, `RolesPage` in `App.jsx`, and the `/roles` sidebar item.
  Resolved by rewriting `role.middleware.js` and using anchored regex dedupe
  on the other three files.

## Deferred

- Seed roles on signup (new tenants have no roles → requirePermission would 403)
- Migrate existing routes to requirePermission (only 2 done as proof)
- Role edit/delete (system roles locked; custom-role creation is future work)
- Show denial reason in frontend gracefully ("you don''t have permission")
- Cache role→permissions per request (currently one query per check; fine for
  low traffic, worth a request-scoped Map if perf shows up)
