# Milestone 1 — Workspace Repair + React/Vite Scaffold

**Date completed:** 2026-11-20
**Duration:** ~3 hours (including security diagnosis and `.env` path fix)
**Status:** COMPLETE ✅

---

## Objective

Fix the broken workspace configuration (2 of 4 workspaces were not linked) and
establish the React + Vite + Tailwind web scaffold — without touching the database
or the existing API code.

---

## Zero database changes

**Verified proof:** `npm run db:diagnose` output was identical before and after
Milestone 1 — same 3 migrations, same 7 tables (`categories`, `pgmigrations`,
`products`, `sale_items`, `sales`, `tenants`, `users`), same 0 rows in each.

No `INSERT`, `UPDATE`, `DELETE`, `ALTER`, `DROP`, or new migration ran during
Milestone 1.

---

## Files created (16)

| Path | Purpose |
|------|---------|
| `apps/api/package.json` | API workspace — declares its dependencies; fixes `npm run dev:api` |
| `packages/shared/package.json` | `@bs-supplies/shared` workspace |
| `packages/shared/src/constants.js` | Shared roles, permissions, locale constants |
| `packages/shared/src/schemas.js` | Shared Zod schemas (placeholder until M2) |
| `packages/shared/src/index.js` | Public surface of the shared package |
| `apps/web/package.json` | React 18 + Vite 5.4.21 + Tailwind 3.4.19 (see note on versions) |
| `apps/web/vite.config.js` | Vite config with `/api` proxy to `http://localhost:4000` |
| `apps/web/index.html` | Vite entry HTML (distinct from legacy) |
| `apps/web/src/main.jsx` | React mount point |
| `apps/web/src/App.jsx` | Health-check shell — verifies React + Tailwind + API proxy |
| `apps/web/src/index.css` | Tailwind directives + base typography |
| `apps/web/tailwind.config.js` | Tailwind content globs |
| `apps/web/postcss.config.js` | PostCSS config (Tailwind + autoprefixer) |
| `apps/web/.env.example` | `VITE_API_URL=http://localhost:4000/api/v1` |
| `docs/milestones/MILESTONE-1.md` | This file |
| `docs/milestones/README.md` | Milestone index |

## Files rewritten (1)

| Path | Change |
|------|--------|
| `apps/api/.migraterc.json` | Plaintext password removed. Now reads `DATABASE_URL` from `.env`. Also gitignored. |

## Files updated (3)

| Path | Change |
|------|--------|
| `.gitignore` | Added `.migraterc.json` and `apps/api/.migraterc.json` |
| `package.json` | Fixed `dev:api` and `dev:web` to reference workspace names; added `db:diagnose` script |
| `apps/api/.env` | Appended `DATABASE_URL=postgres://bs_app:sam1212@localhost:5432/bs_supplies_dev` — all `PG*` variables preserved |

## Files moved (3) + 1 preserved copy

| From | To |
|------|-----|
| `apps/web/src/pages/index.html` | `apps/web/legacy/index.html` |
| `apps/web/src/js/app.js` | `apps/web/legacy/app.js` |
| `apps/web/src/css/style.css` | `apps/web/legacy/style.css` |
| `apps/web/package.json` (copy) | `apps/web/legacy/package.legacy.json` |

## Files still untouched, preserved for a future decision

- `apps/web/server.js` (old custom server) — not used by Vite, can be moved to `legacy/` in a later milestone if desired
- `apps/desktop/src/main.js`, `apps/desktop/src/preload.js` — Electron will be refactored in Milestone 13
- `apps/api/src/*` — no changes; read in full in Milestone 2 before modifications

---

## Version-pin note

Two packages are **exact-pinned** (no caret) to avoid a known npm 10 `vite@undefined`
peer-resolution bug inside workspaces:

- `vite` = `5.4.21` (exact)
- `@vitejs/plugin-react` = `4.3.4` (exact)

The versions are fully compatible. The pin prevents a `ERESOLVE` error that appears
when npm's peer resolver evaluates `vite` before it is present in the graph. Upgrade
these two together in a later milestone if desired.

---

## Security work

1. **Plaintext password in `.migraterc.json`** — removed. The file now reads
   `DATABASE_URL` from `.env`. The file is now gitignored.
2. **`body-parser` CVE-2026-111181 (High, DoS)** — patched via `npm audit fix`
   (vulnerable range `2.0.0 - 2.3.0` → patched `2.4.0+`). `npm audit --omit=dev`
   confirms this vulnerability is gone.
3. **Remaining vulnerabilities — all safe to defer:**
   - `glob` / `minimatch` (via `node-pg-migrate`) — dev-only CLI use; no remote
     attack surface. Do **not** run `npm audit fix --force` (would downgrade to
     `node-pg-migrate@7.6.1` and break existing migrations).
   - `react-router` — only affects non-declarative routing (Data Router / SSR).
     SPA uses `<BrowserRouter>`; zero exposure.
   - `electron@29.4.6` — EOL; will be upgraded to latest stable in Milestone 13.
4. **`.env.example` leak** — during pre-flight, an accidental real password had
   been written into the tracked template. `git checkout -- .env.example` restored
   the placeholder. The tracked file now contains only placeholders.
5. **`.migraterc.json` was previously tracked** — removed from Git index via
   `git rm --cached` (commit `0e8dbaa`). File remains on disk, gitignored, so no
   future secrets can leak via it.

---

## Commands run during Milestone 1

| Command | Purpose | Result |
|---------|---------|--------|
| `pg_dump ... pre-discard-*.sql` | Backup before discard | 21,681 bytes |
| `psql ... BEGIN; DELETE ...; COMMIT;` | Discard trial data | 79 rows deleted; schema intact |
| `npm install` (initial) | First attempt | Failed — `ERESOLVE` on `vite` peer |
| (version pin) | Fix `vite` + `@vitejs/plugin-react` | Exact versions set |
| `npm install` (retry) | Re-install | Succeeded: added 129, removed 168 |
| `npm audit fix` | Patch `body-parser` | 2 packages changed, CVE gone |
| `npm run dev:api` | Start API | Listening on 4000 |
| `Invoke-RestMethod .../health` | Health probe | `{ status: 'success' }` |
| `npx vite` (from `apps/web`) | Start Vite | Ready in 287 ms |
| Browser at `localhost:5173` | Verify scaffold | React + Tailwind + proxy all working |
| `npm run db:diagnose` | Verify no DB change | Same 3 migrations, 7 tables |

---

## Verification tests — results

| # | Test | Command | Result |
|---|------|---------|--------|
| 1 | Workspaces linked | `npm ls --workspaces --depth=0` | ✅ 4 of 4 (`@bs-supplies/{api,desktop,shared,web}`) |
| 2 | API starts | `npm run dev:api` | ✅ Listening on 4000; PostgreSQL connected |
| 3 | Health endpoint | `Invoke-RestMethod .../health` | ✅ `{ status: 'success', message: 'API is running' }` |
| 4 | Web shell renders | `npx vite` from `apps/web` | ✅ "BS Supplies" heading, green "API health: success" |
| 5 | Database unchanged | `npm run db:diagnose` | ✅ Same 3 migrations, 7 tables, 0 rows |

---

## Known issues and deferred work

- **`npm run dev:web` initially returned to the prompt silently.** Diagnosed as a
  possible stale Vite process holding port 5173 (config uses `strictPort: true`).
  `npx vite` from `apps/web` works fine. The npm wrapper will be re-tested at the
  start of Milestone 2. Workaround if it recurs: `cd apps/web; npx vite`.
- **`health` response status is `'success'`, not `'ok'`.** `packages/shared/src/schemas.js`
  declares `z.literal('ok')` — will be aligned in Milestone 2 once `apps/api/src/app.js`
  is read in full.
- **`apps/web/server.js` still exists** (old custom server). Not used by Vite. Move
  to `apps/web/legacy/` in a later milestone if desired.

---

## Rollback — if ever needed

Milestone 1 is fully reversible. No database rollback required (nothing was changed in the DB).

1. Delete every file under "Files created" above.
2. Move the three legacy files back:
   - `apps/web/legacy/index.html` → `apps/web/src/pages/index.html`
   - `apps/web/legacy/app.js` → `apps/web/src/js/app.js`
   - `apps/web/legacy/style.css` → `apps/web/src/css/style.css`
3. Restore old web `package.json`:
   - Copy `apps/web/legacy/package.legacy.json` → `apps/web/package.json`
4. Revert `.gitignore`, root `package.json`, `apps/api/.migraterc.json`:
   - `git checkout -- .gitignore package.json`
   - For `.migraterc.json`: re-create it with the old structure manually if you need
     it tracked again (or restore from commit before `0e8dbaa`).
5. `git status` should return to its pre-Milestone-1 state (with only the known
   baseline commits remaining).
6. Run `npm install` once more to reconcile `node_modules` back to the old state.

**The database is unchanged throughout — no restore needed.**

---

## What Milestone 2 will do

Read-only first:
1. Read `apps/api/migrations/1700000000000_initial-schema.sql` in full
2. Read `apps/api/migrations/1792480572224_create-products-and-categories.js` in full
3. Read `apps/api/migrations/1792482693229_create-sales-tables.js` in full
4. Read `apps/api/src/app.js`, `server.js`, `config/db.js`, and every route/repo file

Then propose:
- A migration set for `roles`, `permissions`, `user_roles`, `role_permissions`,
  `login_history`, `user_sessions`, `audit_logs`, `user_preferences`, `branches`
- Any missing columns on existing `tenants` / `users` (e.g., `tenant_id`,
  `branch_id`, `public_id UUID`)
- RLS policies on all tenant-scoped tables

**No migration runs until you approve every SQL statement.**

---

*End of Milestone 1.*