import { Router } from 'express';
import { createProductSchema } from '../validators/product.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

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
  } catch (error) { next(error); }
});

router.post('/', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error', message: 'Validation failed', errors: parsed.error.errors,
      });
    }
    const d = parsed.data;

    const newProduct = await req.runWithTenant(async (q) => {
      const sql = `
        INSERT INTO products
          (tenant_id, category_id, sku, name, description, purchase_price,
           selling_price, stock_quantity)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;
      const r = await q(sql, [
        req.tenantId, d.categoryId || null, d.sku, d.name, d.description || null,
        d.purchasePrice, d.sellingPrice, d.stockQuantity || 0,
      ]);
      return r.rows[0];
    });

    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'product.created', entityType: 'product', entityId: newProduct.id,
      beforeData: null, afterData: newProduct,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(201).json({ status: 'success', data: newProduct });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        status: 'error', message: 'A product with this SKU already exists.',
      });
    }
    next(error);
  }
});

export default router;
