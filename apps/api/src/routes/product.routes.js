import { Router } from 'express';
import { createProductSchema, updateProductSchema } from '../validators/product.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin, requirePermission } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const branchFilter = req.query.branch_id ? ' AND p.branch_id = $2' : '';
    const params = req.query.branch_id ? [req.tenantId, req.query.branch_id] : [req.tenantId];
    const products = await req.runWithTenant(async (q) => {
      const sql = `
        SELECT p.*, c.name AS category_name, b.name AS branch_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN branches b ON p.branch_id = b.id
        WHERE p.tenant_id = $1 ${branchFilter}
        ORDER BY p.created_at DESC;
      `;
      const result = await q(sql, params);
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
    const brand = (d.brand || '').trim();

    const result = await req.runWithTenant(async (q) => {
      const sql = `
        INSERT INTO products
          (tenant_id, branch_id, category_id, sku, name, description, brand,
           purchase_price, selling_price, stock_quantity, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (tenant_id, branch_id, sku, brand) DO UPDATE SET
          stock_quantity = products.stock_quantity + EXCLUDED.stock_quantity,
          purchase_price = EXCLUDED.purchase_price,
          selling_price = EXCLUDED.selling_price,
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          category_id = EXCLUDED.category_id,
          is_active = EXCLUDED.is_active,
          updated_at = now()
        RETURNING *, (xmax = 0) AS created
      `;
      const r = await q(sql, [
        req.tenantId, d.branchId || null, d.categoryId || null, d.sku, d.name,
        d.description || null, brand, d.purchasePrice, d.sellingPrice,
        d.stockQuantity || 0, d.isActive,
      ]);
      return r.rows[0];
    });

    const { created, ...product } = result;

    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: created ? 'product.created' : 'product.merged',
      entityType: 'product', entityId: product.id,
      beforeData: null, afterData: product,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(created ? 201 : 200).json({
      status: 'success',
      data: product,
      merged: !created,
      message: created ? 'Product created' : `Added ${d.stockQuantity} to existing product (new stock: ${product.stock_quantity})`,
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', requireAuth, requireAdmin, requirePermission('products:edit'), attachTenantContext, async (req, res, next) => {
  try {
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const d = parsed.data;
    const allowed = ['sku','name','description','categoryId','brand','purchasePrice','sellingPrice','stockQuantity','isActive','branchId'];
    const fieldMap = {
      sku: 'sku', name: 'name', description: 'description', categoryId: 'category_id',
      brand: 'brand', purchasePrice: 'purchase_price', sellingPrice: 'selling_price',
      stockQuantity: 'stock_quantity', isActive: 'is_active', branchId: 'branch_id',
    };
    const sets = [];
    const vals = [];
    for (const key of allowed) {
      if (d[key] !== undefined) {
        sets.push(`${fieldMap[key]} = $${vals.length + 1}`);
        vals.push(key === 'categoryId' || key === 'branchId' ? (d[key] || null) : d[key]);
      }
    }
    if (sets.length === 0) return res.status(400).json({ status: 'error', message: 'No fields to update' });
    vals.push(req.tenantId);
    const idIdx = vals.length + 1;
    vals.push(req.params.id);

    const result = await req.runWithTenant(async (q) => {
      const before = await q('SELECT * FROM products WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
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
      return res.status(409).json({ status: 'error', message: 'A product with this SKU + brand already exists in this branch' });
    }
    next(error);
  }
});


router.delete('/:id', requireAuth, requireAdmin, requirePermission('products:archive'), attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      const before = await q('SELECT * FROM products WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      if (before.rows.length === 0) return { notFound: true };
      await q('DELETE FROM products WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      return { before: before.rows[0] };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Product not found' });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'product.deleted', entityType: 'product', entityId: req.params.id,
      beforeData: result.before, afterData: null,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(200).json({ status: 'success', message: 'Product deleted' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({ status: 'error', message: 'Cannot delete — product has been sold or referenced by stock movements' });
    }
    next(error);
  }
});

export default router;


