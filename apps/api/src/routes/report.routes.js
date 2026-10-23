import { Router } from 'express';
import { getSalesSummary } from '../repositories/report.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

// GET /api/v1/reports/summary
router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const summary = await getSalesSummary(req.user.tenantId);
    res.status(200).json({ status: 'success', data: summary });
  } catch (error) {
    next(error);
  }
});

export default router;
