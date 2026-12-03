export const ADMIN_ROLES = new Set(['owner', 'admin']);

export const requireAdmin = (req, res, next) => {
  if (req.user && ADMIN_ROLES.has(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    status: 'error',
    message: 'Access denied. Administrator role required.',
  });
};

export const requireRole = (...roles) => (req, res, next) => {
  if (req.user && roles.includes(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    status: 'error',
    message: `Access denied. Required role: ${roles.join(' or ')}.`,
  });
};

export const requirePermission = (code) => async (req, res, next) => {
  try {
    if (!req.user?.role) return res.status(403).json({ status: 'error', message: 'No role' });
    if (req.user.role === 'owner') return next();
    const { withTenantContext } = await import('../config/tenant-db.js');
    const ok = await withTenantContext(req.user.tenantId, async (q) => {
      const r = await q(
        `SELECT 1 FROM roles ro
           JOIN role_permissions rp ON rp.role_id = ro.id
           JOIN permissions p ON p.id = rp.permission_id
          WHERE ro.tenant_id = $1 AND ro.name = $2 AND p.code = $3
          LIMIT 1`,
        [req.user.tenantId, req.user.role, code]
      );
      return r.rows.length > 0;
    });
    if (!ok) return res.status(403).json({ status: 'error', message: `Missing permission: ${code}` });
    next();
  } catch (e) { next(e); }
};
