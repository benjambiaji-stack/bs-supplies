import { Router } from 'express';
import { createBranchSchema, updateBranchSchema } from '../validators/branch.validator.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin, requirePermission } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT id, name, code, address, phone, email, is_active, is_default, logo_url, created_at, updated_at
           FROM branches WHERE tenant_id = $1 ORDER BY is_default DESC, name ASC`,
        [req.tenantId]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/', requireAuth, requireAdmin, requirePermission('branches:manage'), attachTenantContext, async (req, res, next) => {
  try {
    const parsed = createBranchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const d = parsed.data;
    const row = await req.runWithTenant(async (q) => {
      if (d.isDefault) await q(`UPDATE branches SET is_default = false WHERE tenant_id = $1 AND is_default = true`, [req.tenantId]);
      const r = await q(
        `INSERT INTO branches (tenant_id, name, code, address, phone, email, is_active, is_default, logo_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING id, name, code, address, phone, email, is_active, is_default, logo_url, created_at, updated_at`,
        [req.tenantId, d.name, d.code, d.address || null, d.phone || null, d.email || null, d.isActive, d.isDefault, d.logoUrl || null]
      );
      return r.rows[0];
    });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'branch.created', entityType: 'branch', entityId: row.id,
      beforeData: null, afterData: row,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(201).json({ status: 'success', data: row });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ status: 'error', message: 'Branch code already exists' });
    next(e);
  }
});

router.patch('/:id', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = updateBranchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const d = parsed.data;
    const fieldMap = { name: 'name', code: 'code', address: 'address', phone: 'phone', email: 'email', isActive: 'is_active', isDefault: 'is_default', logoUrl: 'logo_url' };
    const sets = []; const vals = [];
    for (const k of Object.keys(fieldMap)) {
      if (d[k] !== undefined) { sets.push(`${fieldMap[k]} = $${vals.length + 1}`); vals.push(d[k]); }
    }
    if (sets.length === 0) return res.status(400).json({ status: 'error', message: 'No fields' });
    vals.push(req.tenantId); vals.push(req.params.id);
    const result = await req.runWithTenant(async (q) => {
      const before = await q(`SELECT * FROM branches WHERE id = $1 AND tenant_id = $2`, [req.params.id, req.tenantId]);
      if (before.rows.length === 0) return { notFound: true };
      if (d.isDefault === true) await q(`UPDATE branches SET is_default = false WHERE tenant_id = $1 AND id <> $2 AND is_default = true`, [req.tenantId, req.params.id]);
      const r = await q(
        `UPDATE branches SET ${sets.join(', ')}, updated_at = current_timestamp
         WHERE tenant_id = $${vals.length - 1} AND id = $${vals.length}
         RETURNING id, name, code, address, phone, email, is_active, is_default, logo_url, created_at, updated_at`,
        vals
      );
      return { before: before.rows[0], after: r.rows[0] };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Branch not found' });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'branch.updated', entityType: 'branch', entityId: req.params.id,
      beforeData: result.before, afterData: result.after,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(200).json({ status: 'success', data: result.after });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ status: 'error', message: 'Branch code already exists' });
    next(e);
  }
});

export default router;



