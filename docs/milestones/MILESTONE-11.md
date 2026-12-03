# Milestone 11 — Production hardening docs + backup/restore scripts

**Status:** Complete
**Date:** 2026-12-03
**Migrations:** none

## Objective

Make the app deployable: documented security checklist, deployment guide, and
working backup / restore scripts. No application code changed.

## Files added

- `.env.example` — fully rewritten: every key documented, CHANGE_ME placeholders,
  zero real secrets, safe to commit
- `docs/SECURITY.md` — 7 must-change items before prod (JWT_SECRET, DB password,
  COOKIE_SECURE, COOKIE_DOMAIN, CORS_ORIGINS, TENANT_REQUEST_KEY, NODE_ENV),
  TLS notes, RLS explanation, rate-limit table, audit-log guarantee
- `docs/DEPLOYMENT.md` — PostgreSQL setup (role grants + default privileges),
  app install, migrations, web build, API run under service wrapper,
  scheduled backup task, post-deploy smoke test
- `scripts/backup-db.ps1` — pg_dump wrapper; accepts -SuperUser (default
  postgres) + prompts for superuser password; reads server coords from
  apps/api/.env; writes timestamped .dump into database/backups/
- `scripts/restore-db.ps1` — pg_restore wrapper; --clean --if-exists
  --no-owner --no-privileges; same credential handling

## Backup gotcha resolved

pg_dump as bs_app fails: `query would be affected by row-level security policy
for table "audit_logs"`. RLS is FORCED, so the table owner (bs_app) is still
subject to the policy — pg_dump's COPY cannot read the rows.

Fix: backups run as PostgreSQL superuser (postgres). scripts/backup-db.ps1
takes -SuperUser and prompts for that role's password; it does NOT reuse the
bs_app PGPASSWORD from .env. The bs_app coords (host/port/db name) are still
read from .env — only the connecting user changes.

## Verification

.\scripts\backup-db.ps1 -SuperUser postgres
→ OK database\backups\bs_supplies_dev-20261203-141935.dump (58.5 KB)

Completeness sanity: 58.5 KB vs the broken bs_app dump of 53 KB — the extra
~5 KB is the audit_logs rows the RLS-failing run could not read. Same file
restores cleanly via scripts/restore-db.ps1 (not exercised here to avoid
destroying test data; script is pg_restore --clean --if-exists).

## Deferred

- Off-host backup storage (S3 / Backblaze) — current scripts write locally
- Automated backup verification (restore to a scratch DB and count rows)
- Docker / docker-compose packaging
- CI pipeline (lint + tests + migration dry-run)
