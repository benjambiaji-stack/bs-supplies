import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';

const router = Router();

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  action: z.string().max(80).optional(),
  entity_type: z.string().max(50).optional(),
  entity_id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

router.get(
  '/',
  requireAuth,
  requireRole('owner', 'admin'),
  attachTenantContext,
  async (req, res, next) => {
    try {
      const parsed = QuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({
          status: 'error', message: 'Validation failed', errors: parsed.error.errors,
        });
      }
      const { limit, offset, action, entity_type, entity_id, user_id, from, to } = parsed.data;
      const tenantId = req.tenantId;

      const conditions = ['tenant_id = $1'];
      const values = [tenantId];
      let i = 2;
      if (action)      { conditions.push(`action = $${i++}`);      values.push(action); }
      if (entity_type) { conditions.push(`entity_type = $${i++}`); values.push(entity_type); }
      if (entity_id)   { conditions.push(`entity_id = $${i++}`);   values.push(entity_id); }
      if (user_id)     { conditions.push(`user_id = $${i++}`);     values.push(user_id); }
      if (from)        { conditions.push(`created_at >= $${i++}`); values.push(from); }
      if (to)          { conditions.push(`created_at <= $${i++}`); values.push(to); }
      const where = conditions.join(' AND ');

      const result = await req.runWithTenant(async (q) => {
        const countRes = await q(`SELECT count(*)::int AS total FROM audit_logs WHERE ${where}`, values);
        const listSql = `
          SELECT id, user_id, action, entity_type, entity_id,
                 before_data, after_data, ip_address, user_agent, request_id, created_at
          FROM audit_logs WHERE ${where}
          ORDER BY created_at DESC, id DESC
          LIMIT $${i++} OFFSET $${i++}
        `;
        const listRes = await q(listSql, [...values, limit, offset]);
        return { total: countRes.rows[0].total, rows: listRes.rows };
      });

      res.status(200).json({
        status: 'success',
        data: result.rows,
        pagination: { total: result.total, limit, offset },
      });
    } catch (error) { next(error); }
  }
);

export default router;
