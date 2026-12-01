# Milestone 7 — Reports + Dashboard

**Status:** Complete
**Date:** 2026-12-01
**Migrations:** none

## Objective

Reporting endpoints with period filtering, plus a live dashboard. No chart
dependency — trend rendered as plain Tailwind bars.

## API changes (report.repository.js + report.routes.js)

Extended `getSalesSummary` with optional `days` filter; adds `avg_ticket`.
New repository functions + routes:
- `GET /api/v1/reports/summary?days=N` — total_sales, total_revenue, avg_ticket
- `GET /api/v1/reports/top-products?days=N&limit=10` — units + revenue per product
- `GET /api/v1/reports/low-stock?threshold=5` — active products with stock <= threshold
- `GET /api/v1/reports/revenue-trend?days=N` — per-day sales count + revenue

All tenant-scoped via `req.runWithTenant`. `days=0` (or omitted) means all time.

## Web changes

- `pages/ReportsPage.jsx` — period selector (today / 7d / 30d / all), three
  summary cards, revenue trend bars, top-products table, low-stock table
- `pages/DashboardPage.jsx` — rewritten: three live tiles (revenue today,
  sales today, low-stock count) + recent sales list linking to /sales
- `App.jsx` — `/reports` route
- `Sidebar.jsx` — Reports enabled (BarChart3 icon)
- i18n: `reports.*` block + extended `dashboard.*` in en + sw

## Verification

- `/reports` loads, period change refetches cards
- `/dashboard` loads with live tiles + recent sales
- i18n JSON valid (en + sw)

## Deferred

- Charts library (recharts) — current trend is CSS bars
- CSV export, PDF report
- Date-range picker (currently fixed presets)
- Per-cashier / per-category breakdowns
