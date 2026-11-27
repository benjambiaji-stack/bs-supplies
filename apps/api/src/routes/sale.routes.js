import { Router } from 'express';
import { createSale } from '../repositories/sale.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.post('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const { items, paymentMethod } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        status: 'error', message: 'Sale must contain at least one item',
      });
    }

    const sale = await req.runWithTenant(async (q) => {
      return await createSale(q, req.tenantId, req.user.userId, items, paymentMethod);
    });

    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'sale.created', entityType: 'sale', entityId: sale.id,
      beforeData: null, afterData: sale,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(201).json({ status: 'success', data: sale });
  } catch (error) {
    if (
      error.message.includes('Insufficient stock') ||
      error.message.includes('not found')
    ) {
      return res.status(400).json({ status: 'error', message: error.message });
    }
    next(error);
  }
});

export default router;
