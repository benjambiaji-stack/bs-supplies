import { Router } from 'express';
import { getSalesSummary } from '../repositories/report.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';

const router = Router();

router.get('/summary', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const summary = await req.runWithTenant(async (q) => {
      return await getSalesSummary(q, req.tenantId);
    });
    res.status(200).json({ status: 'success', data: summary });
  } catch (error) { next(error); }
});

export default router;
