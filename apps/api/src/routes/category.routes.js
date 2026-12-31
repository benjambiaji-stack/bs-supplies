import { Router } from 'express';
import { createCategorySchema } from '../validators/category.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT id, name, description, is_active, created_at, updated_at
           FROM categories WHERE tenant_id = $1 ORDER BY name ASC`,
        [req.tenantId]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const d = parsed.data;
    const row = await req.runWithTenant(async (q) => {
      const r = await q(
        `INSERT INTO categories (tenant_id, name, description, is_active)
         VALUES ($1, $2, $3, $4) RETURNING id, name, description, is_active, created_at, updated_at`,
        [req.tenantId, d.name, d.description || null, d.isActive]
      );
      return r.rows[0];
    });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'category.created', entityType: 'category', entityId: row.id,
      beforeData: null, afterData: row,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(201).json({ status: 'success', data: row });
  } catch (error) { next(error); }
});


router.delete('/:id', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      const cat = await q('SELECT id, name FROM categories WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      if (cat.rows.length === 0) return { notFound: true };
      // Products reference category_id with ON DELETE SET NULL — products keep, category removed
      await q('DELETE FROM categories WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      return { before: cat.rows[0] };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Category not found' });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'category.deleted', entityType: 'category', entityId: req.params.id,
      beforeData: result.before, afterData: null,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(200).json({ status: 'success', message: 'Category deleted' });
  } catch (e) { next(e); }
});

export default router;

