import { Router } from 'express';
import { getSalesSummary, getTopProducts, getLowStock, getRevenueTrend } from '../repositories/report.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';

const router = Router();
const daysFrom = (req) => Number(req.query.days) || 0;

router.get('/summary', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const summary = await req.runWithTenant((q) => getSalesSummary(q, req.tenantId, daysFrom(req), req.query.branch_id || null));
    res.status(200).json({ status: 'success', data: summary });
  } catch (e) { next(e); }
});

router.get('/top-products', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant((q) => getTopProducts(q, req.tenantId, daysFrom(req), Number(req.query.limit) || 10, req.query.branch_id || null));
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.get('/low-stock', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant((q) => getLowStock(q, req.tenantId, Number(req.query.threshold) || 5));
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.get('/revenue-trend', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant((q) => getRevenueTrend(q, req.tenantId, Number(req.query.days) || 7, req.query.branch_id || null));
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

export default router;

