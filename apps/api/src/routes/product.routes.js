import { Router } from 'express';
import { createProductSchema, updateProductSchema } from '../validators/product.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin, requirePermission } from '../middleware/role.middleware.js';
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

router.post('/', requireAuth, requireAdmin, requirePermission('products:create'), attachTenantContext, async (req, res, next) => {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const d = parsed.data;

    const newProduct = await req.runWithTenant(async (q) => {
      const sql = `
        INSERT INTO products
          (tenant_id, category_id, sku, name, description, brand,
           purchase_price, selling_price, stock_quantity, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `;
      const r = await q(sql, [
        req.tenantId, d.categoryId || null, d.sku, d.name, d.description || null,
        d.brand || null, d.purchasePrice, d.sellingPrice, d.stockQuantity || 0, d.isActive,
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
      return res.status(409).json({ status: 'error', message: 'A product with this SKU already exists.' });
    }
    next(error);
  }
});

router.patch('/:id', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const d = parsed.data;
    const allowed = ['sku','name','description','categoryId','brand','purchasePrice','sellingPrice','stockQuantity','isActive'];
    const fieldMap = {
      sku: 'sku', name: 'name', description: 'description', categoryId: 'category_id',
      brand: 'brand', purchasePrice: 'purchase_price', sellingPrice: 'selling_price',
      stockQuantity: 'stock_quantity', isActive: 'is_active',
    };
    const sets = [];
    const vals = [];
    for (const key of allowed) {
      if (d[key] !== undefined) {
        sets.push(`${fieldMap[key]} = $${vals.length + 1}`);
        vals.push(key === 'categoryId' ? (d[key] || null) : d[key]);
      }
    }
    if (sets.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No fields to update' });
    }
    vals.push(req.tenantId);
    const idIdx = vals.length + 1;
    vals.push(req.params.id);

    const result = await req.runWithTenant(async (q) => {
      const before = await q(`SELECT * FROM products WHERE id = $1 AND tenant_id = $2`, [req.params.id, req.tenantId]);
      if (before.rows.length === 0) return { notFound: true };
      const sql = `UPDATE products SET ${sets.join(', ')}, updated_at = current_timestamp
                   WHERE tenant_id = $${idIdx - 1} AND id = $${idIdx}
                   RETURNING *`;
      const r = await q(sql, vals);
      return { before: before.rows[0], after: r.rows[0] };
    });

    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Product not found' });

    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'product.updated', entityType: 'product', entityId: req.params.id,
      beforeData: result.before, afterData: result.after,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(200).json({ status: 'success', data: result.after });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ status: 'error', message: 'A product with this SKU already exists.' });
    }
    next(error);
  }
});

export default router;


