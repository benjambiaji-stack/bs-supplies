# Milestone 5 — Products + Categories

**Status:** Complete
**Date:** 2026-11-27
**Migrations:** none

## Objective

Full CRUD (minus hard delete) for products and categories, tenant-scoped,
admin-gated, audit-logged. Brand kept as a free-text column on products
(a real `brands` table is deferred — no migration in this milestone).

## API changes

New:
- `GET  /api/v1/categories` — list (auth, tenant-scoped)
- `POST /api/v1/categories` — create (admin, audit `category.created`)
- `PATCH /api/v1/products/:id` — partial update (admin, audit
  `product.updated` with before/after)

Extended:
- `POST /api/v1/products` now accepts `brand` and `isActive`
- `createProductSchema` adds `brand` + `isActive`; `updateProductSchema` is
  `.partial()` of it
- `product.routes.js` rewritten: PATCH builds dynamic SET list from allowed
  fields only (fieldMap whitelist), sets `updated_at = current_timestamp`
  manually (no trigger exists)
- `app.js` mounts `category.routes.js` at `/api/v1/categories`

## Web changes

- `pages/CategoriesPage.jsx` — list + create modal
- `pages/ProductsPage.jsx` — list + create/edit modal: SKU, name, description,
  category select, brand, purchase/selling price, stock, active checkbox
- `App.jsx` — `/products`, `/categories` routes
- `Sidebar.jsx` — Products enabled, Categories added (Layers icon)
- i18n: `products.*` + `categories.*` blocks, `nav.categories` in en + sw

## Verification

`node scripts/smoke-m5.mjs`:
- login 200
- POST /categories 201
- GET /categories 200 count 1
- POST /products 201
- PATCH /products 200 (newPrice 25.00, active false)
- GET /products 200 count 1

Browser:
- /categories loads, create works
- /products loads, create with category + brand works, edit (price + active
  toggle) works, row reflects updates

## Gotchas captured

- `categories`/`products` have NO updated_at trigger — PATCH must set it.
- PowerShell mangles backticks inside `node -e` — use `.mjs` scripts
  (`seed-demo.mjs`, `smoke-m5.mjs`).
- `npm -w apps/web ...` and `Set-Content` do not create missing directories —
  `New-Item -ItemType Directory -Force` first.

## Deferred

- Hard delete / soft delete endpoint (needs RESTRICT-safe strategy: sale_items
  references products with ON DELETE RESTRICT)
- Pagination, search, bulk import
- Separate `brands` table
