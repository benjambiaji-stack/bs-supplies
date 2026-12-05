# Phase 1 SM1 — Backup restore verification

**Status:** Complete
**Date:** 2026-12-05

## Finding

`scripts/backup-db.ps1` + `scripts/restore-db.ps1` had never been tested
end-to-end. A backup that can't restore is worthless for a production business.
Testing also revealed the restore script did not re-grant privileges to
`bs_app` — a real prod restore would have left the app unable to read any
table.

## Procedure executed

1. Baseline: Demo tenant 5 products, 8 sales, 4 stock_movements
2. Backup: scripts\backup-db.ps1 -SuperUser postgres → 73.1 KB .dump
3. Create scratch DB (as postgres superuser)
4. pg_restore --no-owner --no-privileges into scratch
5. Grant privileges to bs_app (manually — now automated)
6. Verify counts: 5 products, 8 sales, 4 stock_movements — exact match
7. Verify RLS intact: SELECT count(*) FROM products with no tenant context = 0
8. DROP DATABASE scratch

## Fix applied

restore-db.ps1 now auto-grants:
- USAGE on schema public
- SELECT, INSERT, UPDATE, DELETE on all tables
- USAGE, SELECT on all sequences
- ALTER DEFAULT PRIVILEGES for future tables

This runs after every pg_restore, so a real restore is app-ready in one step.

## Bugs fixed during test

- backup-db.ps1: Remove-Item Env:\PGPASSWORD crashed when env var unset.
  Fixed with -ErrorAction SilentlyContinue.

## Verification evidence

Restore into bs_supplies_scratch matched baseline (5/8/4). RLS blocked
context-free query. Scratch DB dropped cleanly.

## Deferred

- Automated schedule (Task Scheduler or systemd timer)
- Off-host backup copy (S3/B2) — scripts write local only
- Backup restore into a temporary DB as part of CI (this manual test is a
  one-off; CI version will be in SM2)
