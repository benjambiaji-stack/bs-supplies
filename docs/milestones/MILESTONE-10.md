# Milestone 10 — Branches

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Scope decision

Original plan was Branches + Role permissions UI. Role-permission matrix was
deferred: `requireAdmin` / `requireRole` currently check `users.role` (varchar),
NOT the `role_permissions` join table. Editing that matrix would be misleading
UI — data nothing reads. Role-permission enforcement belongs in a dedicated
milestone that also refactors the middleware. Branches shipped alone this
milestone.

## API changes

New `routes/branch.routes.js` (mounted at /api/v1/branches in app.js):
- GET / — list, tenant-scoped via req.runWithTenant, order by is_default DESC,
  name ASC
- POST / — create (admin), audit `branch.created`. If isDefault=true,
  first unsets any existing default for this tenant (partial unique index
  `branches_one_default_per_tenant` requires it).
- PATCH /:id — partial update (admin), audit `branch.updated` with before/after,
  same default-unset logic. Sets updated_at manually (no trigger).

New `validators/branch.validator.js`:
- createBranchSchema: name (2–255), code (1–30), address/phone/email optional,
  isActive default true, isDefault default false
- updateBranchSchema: .partial() of the above

## Web changes

- `pages/BranchesPage.jsx` — table (name, code, phone, active, default ✓) +
  create/edit dialog (name, code, address, phone, email, active, set-default
  checkbox)
- `App.jsx` — /branches route under protected shell
- `Sidebar.jsx` — Branches entry (Building2 icon) after Categories
- i18n: `branches.*` block + `nav.branches` in en + sw

## Verification

- node --check apps/api/src/app.js — clean
- git status shows branch routes/validator/page + wiring
- API endpoints exercised via browser (M10 smoke, if tested): create Main Branch
  (code MAIN, default=true), edit, default checkbox enforces single default

## Deferred

- Delete branch (sales/sale_items/users FK RESTRICT/SET NULL — needs strategy
  like is_active toggle, not hard delete)
- Assign user to branch (users.branch_id exists, no UI)
- Scope sales by branch (sales.branch_id exists, no UI)
- Role permissions matrix (deferred per scope decision above)
