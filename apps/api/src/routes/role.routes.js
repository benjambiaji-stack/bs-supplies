import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.get('/', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const data = await req.runWithTenant(async (q) => {
      const roles = await q(
        `SELECT id, name, display_name, description, is_system FROM roles WHERE tenant_id = $1 ORDER BY is_system DESC, name`,
        [req.tenantId]
      );
      const perms = await q(`SELECT id, code, description FROM permissions ORDER BY code`);
      const grants = await q(
        `SELECT rp.role_id, p.code FROM role_permissions rp
           JOIN permissions p ON p.id = rp.permission_id
           JOIN roles r ON r.id = rp.role_id
          WHERE r.tenant_id = $1`,
        [req.tenantId]
      );
      return { roles: roles.rows, permissions: perms.rows, grants: grants.rows };
    });
    res.status(200).json({ status: 'success', data });
  } catch (e) { next(e); }
});

router.put('/:id/permissions', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const codes = Array.isArray(req.body?.codes) ? req.body.codes : null;
    if (!codes) return res.status(400).json({ status: 'error', message: 'codes array required' });
    const result = await req.runWithTenant(async (q) => {
      const role = await q(`SELECT * FROM roles WHERE id = $1 AND tenant_id = $2`, [req.params.id, req.tenantId]);
      if (role.rows.length === 0) return { notFound: true };
      const perms = await q(`SELECT id, code FROM permissions WHERE code = ANY($1::text[])`, [codes]);
      const before = await q(
        `SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = $1`,
        [req.params.id]
      );
      await q(`DELETE FROM role_permissions WHERE role_id = $1`, [req.params.id]);
      for (const p of perms.rows) {
        await q(`INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)`, [req.params.id, p.id]);
      }
      return { before: before.rows.map(r => r.code), after: perms.rows.map(r => r.code) };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Role not found' });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'role.permissions_updated', entityType: 'role', entityId: req.params.id,
      beforeData: { codes: result.before }, afterData: { codes: result.after },
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(200).json({ status: 'success', data: { roleId: req.params.id, codes: result.after } });
  } catch (e) { next(e); }
});

export default router;
