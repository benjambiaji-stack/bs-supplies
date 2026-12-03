# Milestone 14 — Branch scoping

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Objective

Make the branches table meaningful. Assign users to branches, tag sales with
a branch, and filter sales/reports by the currently selected branch.

## API changes

- `POST /auth/create-user` now accepts optional `branchId`, applied via a
  tenant-scoped UPDATE after registerUser.
- `GET /auth/users` now returns `branchId` on each user.
- `POST /sales` resolves `branch_id` deterministically when not provided:
  1. body.branchId (if it exists in tenant)
  2. user's own branch_id
  3. tenant default branch (is_default = true)
  4. any active branch
  5. null
  Sale + sale_items both carry the resolved `branch_id`.
- `GET /sales?branch_id=X` — filters list. Includes `branch_name` via join.
- Report repository extended: `getSalesSummary`, `getTopProducts`,
  `getRevenueTrend` accept optional `branchId`. Fixed SQL param counter that
  was starting at 1 instead of 2 (was breaking 500 on every report query
  until this milestone). Report routes read `?branch_id=` query param.

## Web changes

- New `context/BranchContext.jsx` — holds selected branchId (localStorage),
  fetches branches, gated on `!booting && !!user` (was silently 401ing
  before auth boot finished).
- `main.jsx` — wraps App in `BranchProvider` inside AuthProvider.
- `Topbar.jsx` — owner/admin see a branch dropdown ("All branches" + list).
  Non-admin/seller users don't see it (they're scoped to their own branch
  server-side automatically).
- `SalesPage.jsx` — reads branchId from context, passes to /sales query.
  Added "Branch" column showing `branch_name`.
- `ReportsPage.jsx` — appends `&branch_id=` to all four report queries.
- `UsersPage.jsx` — Create-user dialog gets branch dropdown.
- i18n: `sales.branch`, `branches.all` in en + sw.

## Verification

- Admin logs in on Demo tenant → Topbar dropdown shows "All branches" +
  "toronto". No dropdown for seller (luther@gmail.com).
- /reports/summary?days=7 returns 146000 (5 sales), with `&branch_id=toronto`
  returns 70000 (2 sales). Numbers change live when picking a branch.
- /sales shows Branch column with "toronto".
- Create user with toronto assigned → user's POS sales auto-tag with toronto.

## Bugs fixed during the milestone

- **Report SQL param counter** — `buildFilter` started `i=1`, causing the SQL
  to emit `$1` twice for tenant + days. PG saw "prepared statement requires 1"
  when 2 params bound. Fixed by starting at `i=2` (tenant is always $1).
- **Topbar branch picker hidden** — `BranchProvider` fired the /branches query
  before AuthProvider finished its boot refresh, silently 401ing. Fixed by
  gating with `enabled: !booting && !!user`.
- **ReportsPage quoting** — PowerShell 5.1 backtick mangling on nested
  templates. Resolved by full-file rewrite instead of string replace.
- **PowerShell `$1` eating** — several `Replace` blocks destroyed SQL
  placeholders (`branch_id = ` instead of `branch_id = $1`). Resolved by
  rewriting whole files.

## Deferred

- sale_items branch_id set — but no UI to reassign an existing sale's branch.
- Branch-scoped stock levels (products still tenant-wide; per-branch stock
  is a v2 feature).
- Branch picker hidden for sellers — they're auto-scoped, which is correct,
  but a visual indicator ("your branch: toronto") would be nice.
