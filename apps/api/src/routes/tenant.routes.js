import { Router } from 'express';
import { createTenantSchema } from '../validators/tenant.validator.js';
import { createTenant } from '../repositories/tenant.repository.js';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.middleware.js'; // <-- Added

const router = Router();

// POST /api/v1/tenants (Public route - for registration)
router.post('/', async (req, res, next) => {
  try {
    const validationResult = createTenantSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: validationResult.error.errors
      });
    }

    const newTenant = await createTenant(validationResult.data.name);
    res.status(201).json({
      status: 'success',
      data: newTenant
    });

  } catch (error) {
    next(error);
  }
});

// GET /api/v1/tenants/me (Protected route)
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    // req.user.tenantId comes from the JWT token!
    const tenantId = req.user.tenantId;

    const sql = `SELECT id, name, created_at FROM tenants WHERE id = $1`;
    const result = await query(sql, [tenantId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Tenant not found' });
    }

    res.status(200).json({ status: 'success', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

export default router;
