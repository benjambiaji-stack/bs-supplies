import { Router } from 'express';
import { createTenantSchema } from '../validators/tenant.validator.js';
import { createTenant } from '../repositories/tenant.repository.js';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { tenantLimiter } from '../middleware/rate-limit.middleware.js';

const router = Router();

const TENANT_REQUEST_KEY =
  process.env.TENANT_REQUEST_KEY || 'dev-tenant-signup-key-do-not-use-in-prod';

router.post('/', tenantLimiter, async (req, res, next) => {
  try {
    const provided = req.header('X-Tenant-Request-Key');
    if (!provided || provided !== TENANT_REQUEST_KEY) {
      return res.status(403).json({
        status: 'error',
        message: 'Tenant creation requires a valid X-Tenant-Request-Key header',
      });
    }

    const validationResult = createTenantSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: validationResult.error.errors,
      });
    }

    const newTenant = await createTenant(validationResult.data.name);
    res.status(201).json({ status: 'success', data: newTenant });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const sql = `SELECT id, name, created_at FROM tenants WHERE id = $1`;
    const result = await query(sql, [tenantId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Tenant not found' });
    }
    res.status(200).json({ status: 'success', data: { ...result.rows[0], role: req.user.role, userId: req.user.userId, email: req.user.email } });
  } catch (error) {
    next(error);
  }
});

export default router;

