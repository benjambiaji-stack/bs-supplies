import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';

const router = Router();

const PrefsSchema = z.object({
  language: z.enum(['en', 'sw']).optional(),
  fontFamily: z.string().max(50).optional(),
});

router.get('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const row = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT language, font_family FROM user_preferences WHERE user_id = $1`,
        [req.user.userId]
      );
      return r.rows[0] || { language: 'en', font_family: 'Inter' };
    });
    res.status(200).json({ status: 'success', data: { language: row.language, fontFamily: row.font_family } });
  } catch (error) { next(error); }
});

router.put('/', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = PrefsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const { language, fontFamily } = parsed.data;
    const row = await req.runWithTenant(async (q) => {
      const r = await q(
        `INSERT INTO user_preferences (user_id, language, font_family, updated_at)
         VALUES ($1, COALESCE($2, 'en'), COALESCE($3, 'Inter'), current_timestamp)
         ON CONFLICT (user_id) DO UPDATE
           SET language = COALESCE(EXCLUDED.language, user_preferences.language),
               font_family = COALESCE(EXCLUDED.font_family, user_preferences.font_family),
               updated_at = current_timestamp
         RETURNING language, font_family`,
        [req.user.userId, language || null, fontFamily || null]
      );
      return r.rows[0];
    });
    res.status(200).json({ status: 'success', data: { language: row.language, fontFamily: row.font_family } });
  } catch (error) { next(error); }
});

export default router;
