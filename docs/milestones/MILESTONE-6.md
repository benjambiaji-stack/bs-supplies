# Milestone 6 — Sales / POS

**Status:** Complete
**Date:** 2026-11-27
**Migrations:** none

## Objective

Sales recording via a POS-style UI: pick products, set quantities, complete a
sale with payment method and optional customer, then view the receipt. Stock
decrement already existed in `createSale` (transaction + FOR UPDATE) — no
change needed there.

## API changes

New:
- `GET  /api/v1/sales` — list (auth, tenant-scoped) with cashier email +
  item_count, newest first, LIMIT 200
- `GET  /api/v1/sales/:id` — single sale + items (joined product name + sku)

Extended:
- `POST /api/v1/sales` now accepts optional `customerName` / `customerPhone`,
  applied via a second tenant-scoped UPDATE after insert (COALESCE keeps
  existing values)

## Web changes

- `pages/SalesPage.jsx` — sales list + New Sale dialog: product search, cart
  with qty clamp to stock, running total, payment method select, optional
  customer fields
- `pages/SaleDetailPage.jsx` — receipt view: header (date/cashier/method/
  status/customer), line items, total
- `App.jsx` — `/sales`, `/sales/:id` routes
- `Sidebar.jsx` — Sales enabled (ShoppingCart icon)
- i18n: `sales.*` block in en + sw

## Notes on RLS

`sale_items` has no `tenant_id`; its RLS policy uses `EXISTS (SELECT 1 FROM
sales WHERE sales.id = sale_items.sale_id AND sales.tenant_id = ...)`. All
GET queries therefore reach `sale_items` through a `sales` join / subquery,
which is already tenant-safe.

## Verification

Browser:
- /sales lists (empty initially), New sale dialog picks products, completes
- After checkout: sale row appears, product stock decremented
- Click sale date -> receipt renders with items + total

## Deferred

- Refund / void (needs sale_items reversal + audit)
- Discounts / tax input (columns exist, UI does not)
- Receipt printing, PDF export
- Pagination / date filtering on the list
