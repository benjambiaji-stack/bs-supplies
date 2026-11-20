import { Router } from 'express';
import { createProductSchema } from '../validators/product.validator.js';
import { createProduct } from '../repositories/product.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';

const router = Router();

// GET /api/v1/products — tenant-scoped via withTenantContext.
// Queries run inside req.runWithTenant(...) inherit app.tenant_id.
router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const products = await req.runWithTenant(async (q) => {
      const sql = `
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.tenant_id = $1
        ORDER BY p.created_at DESC;
      `;
      const result = await q(sql, [req.tenantId]);
      return result.rows;
    });
    res.status(200).json({ status: 'success', data: products });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/products — unchanged for 2C-1. Will convert to tenant context
// and audit logging in 2C-2/2C-3.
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