import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

// ===== ANNOUNCEMENTS =====
const AnnouncementSchema = z.object({
  title: z.string().min(2).max(200),
  body: z.string().min(1).max(10000),
  isPinned: z.boolean().optional().default(false),
});

router.get('/announcements', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT a.id, a.title, a.body, a.is_pinned, a.created_at,
                u.first_name || ' ' || u.last_name AS author_name,
                (SELECT count(*)::int FROM announcement_reads ar WHERE ar.announcement_id = a.id) AS read_count,
                EXISTS (SELECT 1 FROM announcement_reads ar WHERE ar.announcement_id = a.id AND ar.user_id = $2) AS is_read
           FROM announcements a JOIN users u ON a.author_id = u.id
          WHERE a.tenant_id = $1
          ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT 100`,
        [req.tenantId, req.user.userId]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/announcements', requireAuth, requireAdmin, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = AnnouncementSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const d = parsed.data;
    const row = await req.runWithTenant(async (q) => {
      const r = await q(
        `INSERT INTO announcements (tenant_id, author_id, title, body, is_pinned)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, title, body, is_pinned, created_at`,
        [req.tenantId, req.user.userId, d.title, d.body, d.isPinned]
      );
      return r.rows[0];
    });
    await logAudit({
      tenantId: req.tenantId, userId: req.user.userId,
      action: 'announcement.created', entityType: 'announcement', entityId: row.id,
      beforeData: null, afterData: row,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(201).json({ status: 'success', data: row });
  } catch (e) { next(e); }
});

router.post('/announcements/:id/read', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    await req.runWithTenant(async (q) => {
      await q(
        `INSERT INTO announcement_reads (announcement_id, user_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [req.params.id, req.user.userId]
      );
    });
    res.status(200).json({ status: 'success' });
  } catch (e) { next(e); }
});

// ===== MESSAGES =====
const MessageSchema = z.object({
  body: z.string().min(1).max(2000),
  channel: z.string().min(1).max(50).default('general'),
});

router.get('/messages', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const channel = req.query.channel || 'general';
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT m.id, m.body, m.channel, m.created_at,
                u.first_name || ' ' || u.last_name AS author_name,
                u.email AS author_email
           FROM messages m JOIN users u ON m.author_id = u.id
          WHERE m.tenant_id = $1 AND m.channel = $2
          ORDER BY m.created_at ASC LIMIT 200`,
        [req.tenantId, channel]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/messages', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = MessageSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const { body, channel } = parsed.data;
    const row = await req.runWithTenant(async (q) => {
      const r = await q(
        `INSERT INTO messages (tenant_id, author_id, channel, body)
         VALUES ($1, $2, $3, $4)
         RETURNING id, body, channel, created_at`,
        [req.tenantId, req.user.userId, channel, body]
      );
      return r.rows[0];
    });
    res.status(201).json({ status: 'success', data: row });
  } catch (e) { next(e); }
});

export default router;
