import { Router } from 'express';
import { createSale } from '../repositories/sale.repository.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const branchFilter = req.query.branch_id ? ' AND s.branch_id = $2' : '';
    const params = req.query.branch_id ? [req.tenantId, req.query.branch_id] : [req.tenantId];
    
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT s.id, s.created_at, s.total_amount, s.payment_method, s.status, b.name AS branch_name,
                s.customer_name, s.customer_phone, u.email AS cashier_email,
                (SELECT count(*) FROM sale_items si WHERE si.sale_id = s.id)::int AS item_count
           FROM sales s
           LEFT JOIN users u ON s.user_id = u.id
           LEFT JOIN branches b ON s.branch_id = b.id
          WHERE s.tenant_id = $1 ${branchFilter}
          ORDER BY s.created_at DESC
          LIMIT 200`,
        params
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (error) { next(error); }
});

router.get('/:id', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      const s = await q(
        `SELECT s.*, u.email AS cashier_email, b.name AS branch_name
           FROM sales s 
           LEFT JOIN users u ON s.user_id = u.id 
           LEFT JOIN branches b ON s.branch_id = b.id
          WHERE s.id = $1 AND s.tenant_id = $2`,
        [req.params.id, req.tenantId]
      );
      if (s.rows.length === 0) return { notFound: true };
      const items = await q(
        `SELECT si.id, si.product_id, si.quantity, si.unit_price, si.total_price,
                p.name AS product_name, p.sku
           FROM sale_items si
           JOIN products p ON si.product_id = p.id
          WHERE si.sale_id = $1`,
        [req.params.id]
      );
      return { sale: s.rows[0], items: items.rows };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Sale not found' });
    res.status(200).json({ status: 'success', data: { ...result.sale, items: result.items } });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const { items, paymentMethod, customerName, customerPhone, clientId } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Sale must contain at least one item' });
    }

    const branchId = await req.runWithTenant(async (q) => {
      if (req.body.branchId) {
        const b = await q(`SELECT id FROM branches WHERE id = $1 AND tenant_id = $2`, [req.body.branchId, req.tenantId]);
        return b.rows[0]?.id || null;
      }
      const u = await q(`SELECT branch_id FROM users WHERE id = $1`, [req.user.userId]);
      if (u.rows[0]?.branch_id) return u.rows[0].branch_id;
      const d = await q(`SELECT id FROM branches WHERE tenant_id = $1 AND is_default = true AND is_active = true LIMIT 1`, [req.tenantId]);
      if (d.rows[0]?.id) return d.rows[0].id;
      const a = await q(`SELECT id FROM branches WHERE tenant_id = $1 AND is_active = true ORDER BY created_at LIMIT 1`, [req.tenantId]);
      return a.rows[0]?.id || null;
    });

    const existing = clientId
      ? await req.runWithTenant((q) => q('SELECT * FROM sales WHERE tenant_id = $1 AND client_id = $2', [req.tenantId, clientId]))
      : { rows: [] };
    if (existing.rows.length > 0) {
      return res.status(200).json({ status: 'success', data: existing.rows[0], idempotent: true });
    }
    
    const sale = await req.runWithTenant(async (q) => {
      return await createSale(q, req.tenantId, req.user.userId, items, paymentMethod, branchId);
    });
    if (clientId) {
      await req.runWithTenant((q) => q('UPDATE sales SET client_id = $1 WHERE id = $2', [clientId, sale.id]));
    }
    

    if (customerName || customerPhone) {
      await req.runWithTenant(async (q) => {
        await q(
          `UPDATE sales SET customer_name = COALESCE($1, customer_name),
                            customer_phone = COALESCE($2, customer_phone)
            WHERE id = $3 AND tenant_id = $4`,
          [customerName || null, customerPhone || null, sale.id, req.tenantId]
        );
      });
    }

    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'sale.created', entityType: 'sale', entityId: sale.id,
      beforeData: null, afterData: sale,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(201).json({ status: 'success', data: sale });
  } catch (error) {
    if (error.message.includes('Insufficient stock') || error.message.includes('not found')) {
      return res.status(400).json({ status: 'error', message: error.message });
    }
    next(error);
  }
});

export default router;

