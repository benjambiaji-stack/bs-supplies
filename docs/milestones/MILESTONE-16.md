# Milestone 16 — Production features + hosting

**Status:** Complete
**Date:** 2026-12-04
**Migrations:** none

## Objective

Close the last two functional gaps before deploy (password change, sale stock
ledger), and provide concrete hosting artifacts for Render.com + a portable
Dockerfile for VPS migration.

## Password change

- `POST /api/v1/auth/change-password` (requireAuth)
  Validates currentPassword against stored argon2 hash, hashes newPassword,
  updates users.password_hash, audits as `user.password_changed`.
- Settings page gets a "Change password" section: current / new / confirm
  with client-side length + match validation and inline success/error.

## Auto stock movement on sale

`createSale` now inserts a `stock_movements` row per sold item inside the
same tenant transaction as the product UPDATE. `movement_type='sale'`,
`reference='pos'`, `quantity=-sold`, `quantity_before/after` from the
locked SELECT FOR UPDATE. Fixes the inventory ledger gap where POS decremented
products but left no audit trail.

## Hosting artifacts

- `render.yaml` — Render.com blueprint: 1 web service (API), 1 static site
  (Vite build), 1 PostgreSQL. Auto-provisions JWT_SECRET and
  TENANT_REQUEST_KEY (generateValue: true). COOKIE_SECURE=true,
  COOKIE_DOMAIN=.onrender.com for HTTPS. CORS_ORIGINS points at the static
  site domain. Static site has SPA fallback rewrite `/* -> /index.html`.
- `Dockerfile.api` — Node 22 alpine, workspaces install, exposes 4000, runs
  `node apps/api/src/server.js`. For future VPS / Fly.io deploy.
- `docs/HOSTING.md` — step-by-step Render deploy: fork repo, create Blueprint,
  wait for migrations, seed demo admin, verify health. Migration command
  documented (`npm run migrate -w apps/api`).

## Verification

- Password change: current-password wrong -> 401; correct -> 200; new hash
  succeeds on next login; audit entry `user.password_changed`.
- Sale creates stock_movement: POST /sales returns 201, GET /stock/movements
  top row shows `movement_type: "sale", quantity: -1, reference: "pos"`,
  branch_name populated, stock_quantity dropped by 1.
- render.yaml validates against Render Blueprint spec (dry-run in dashboard).

## Deferred

- Password reset via email (needs transactional email — Postmark/SendGrid)
- Email verification on signup
- Docker compose with web + nginx + postgres
- CI pipeline (GitHub Actions: test + migrate dry-run)
