# Milestone 15 — Stock adjustments

**Status:** Complete
**Date:** 2026-12-04
**Migrations:** 1796400000000_create-stock-movements

## Objective

Add a real inventory layer: track every stock change with before/after, reason,
type, and audit. Existing stock_quantity is a single mutable column — this
milestone adds the historical record and the adjustment workflow.

## Migration 1796400000000

New table `stock_movements` (RLS enabled + forced):
- id, tenant_id, product_id, branch_id (nullable), user_id
- movement_type: adjustment | purchase | sale | return | damage | transfer
- quantity (signed), quantity_before, quantity_after
- reason, reference (optional)
- created_at
- indexes on (tenant_id, created_at) and (product_id)

## API

- `POST /api/v1/stock/adjust` — requires `stock:adjust` permission. Locking
  read (SELECT FOR UPDATE) on product, computes after, rejects negative,
  updates product, inserts stock_movements row, audits as `stock.<type>`.
  Payload: productId, quantity (signed int, !=0), reason, reference,
  movementType, optional branchId.
- `GET /api/v1/stock/movements` — list with product name/sku, branch name,
  user email. Supports `?branch_id=` filter, `?limit=` (default 100, max 500).

## Web

- `pages/StockPage.jsx` — movement history table (date, product, branch, type,
  quantity with +/– color, before, after, reason). Adjust-stock modal:
  searchable product picker (name/sku), type selector, signed quantity,
  reason, reference.
- `App.jsx` — `/stock` route
- `Sidebar.jsx` — Stock entry (Warehouse icon) after Categories
- i18n: `stock.*` block in en + sw

## Verification

- Migration applied: 6 migrations total
- Adjust `+5` on a product → movement row green +5, product stock increases
- Adjust `-10000` on a low-stock product → 400 "Cannot reduce below zero"
  (stock unchanged)
- Product picker search filters by name and SKU
- Branch filter works (when Topbar has a branch selected)

## Deferred

- Auto stock movement on sale creation — POS already decrements products
  but does NOT write a stock_movements row. Should be added as a follow-up
  (small change in sale.repository.js).
- Purchase orders / receiving workflow
- Stock-take / audit report (compare counted vs system)
- Per-branch stock levels (products.stock_quantity is tenant-wide)
