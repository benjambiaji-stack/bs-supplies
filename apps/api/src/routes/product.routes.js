import { Router } from 'express';
import { createProductSchema } from '../validators/product.validator.js';
import { createProduct, getProductsByTenant } from '../repositories/product.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js'; // <-- ADDED THIS

const router = Router();

// GET /api/v1/products (Protected)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const products = await getProductsByTenant(req.user.tenantId);
    res.status(200).json({ status: 'success', data: products });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/products (Protected + Admin Only)
router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const validationResult = createProductSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: validationResult.error.errors
      });
    }

    const newProduct = await createProduct(req.user.tenantId, validationResult.data);
    res.status(201).json({ status: 'success', data: newProduct });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ status: 'error', message: 'A product with this SKU already exists.' });
    }
    next(error);
  }
});

export default router;
