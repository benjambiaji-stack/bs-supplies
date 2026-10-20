import { Router } from 'express';
import { createSale } from '../repositories/sale.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { items, paymentMethod } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Sale must contain at least one item' });
    }
    const sale = await createSale(req.user.tenantId, req.user.userId, items, paymentMethod);
    res.status(201).json({ status: 'success', data: sale });
  } catch (error) {
    if (error.message.includes('Insufficient stock') || error.message.includes('not found')) {
      return res.status(400).json({ status: 'error', message: error.message });
    }
    next(error);
  }
});

export default router;
