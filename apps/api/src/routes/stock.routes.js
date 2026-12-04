import { Router } from 'express';
import { adjustStockSchema } from '../validators/stock.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin, requirePermission } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/movements', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const branchFilter = req.query.branch_id ? ' AND sm.branch_id = $2' : '';
    const params = req.query.branch_id ? [req.tenantId, req.query.branch_id, limit] : [req.tenantId, limit];
    const limitParam = req.query.branch_id ? '$3' : '$2';
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT sm.id, sm.movement_type, sm.quantity, sm.quantity_before, sm.quantity_after,
                sm.reason, sm.reference, sm.created_at,
                p.name AS product_name, p.sku,
                b.name AS branch_name,
                u.email AS user_email
           FROM stock_movements sm
           JOIN products p ON sm.product_id = p.id
           LEFT JOIN branches b ON sm.branch_id = b.id
           LEFT JOIN users u ON sm.user_id = u.id
          WHERE sm.tenant_id = $1 ${branchFilter}
          ORDER BY sm.created_at DESC
          LIMIT ${limitParam}`,
        params
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/adjust', requireAuth, requireAdmin, requirePermission('stock:adjust'), attachTenantContext, async (req, res, next) => {
  try {
    const parsed = adjustStockSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const d = parsed.data;
    const result = await req.runWithTenant(async (q) => {
      const p = await q(
        `SELECT id, name, stock_quantity FROM products WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [d.productId, req.tenantId]
      );
      if (p.rows.length === 0) return { notFound: true };
      const before = p.rows[0].stock_quantity;
      const after = before + d.quantity;
      if (after < 0) return { negative: true, available: before };
      await q(`UPDATE products SET stock_quantity = $1, updated_at = current_timestamp WHERE id = $2`, [after, d.productId]);
      const m = await q(
        `INSERT INTO stock_movements
          (tenant_id, product_id, branch_id, user_id, movement_type, quantity, quantity_before, quantity_after, reason, reference)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id, created_at`,
        [req.tenantId, d.productId, d.branchId || null, req.user.userId, d.movementType, d.quantity, before, after, d.reason || null, d.reference || null]
      );
      return { product: p.rows[0], before, after, movement: m.rows[0] };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Product not found' });
    if (result.negative) return res.status(400).json({ status: 'error', message: `Cannot reduce below zero (available: ${result.available})` });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: `stock.${d.movementType}`, entityType: 'product', entityId: d.productId,
      beforeData: { stock: result.before }, afterData: { stock: result.after, quantity: d.quantity, reason: d.reason },
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(201).json({ status: 'success', data: { productId: d.productId, before: result.before, after: result.after, movementId: result.movement.id } });
  } catch (e) { next(e); }
});

export default router;
