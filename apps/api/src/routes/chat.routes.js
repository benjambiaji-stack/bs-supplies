import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { attachTenantContext } from '../middleware/tenant-context.middleware.js';
import { logAudit } from '../services/audit.service.js';
import { emitToChannel, emitToUser } from '../config/socket.js';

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
        `SELECT m.id, m.body, m.channel, m.author_id, m.created_at,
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


// ===== BRANCH CHANNELS (reuse messages) =====
// channel = 'branch:<branchId>' � scope: user must have access to that branch or be owner/admin
router.post('/channel/read', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const channel = String(req.body?.channel || '').slice(0, 100);
    if (!channel) return res.status(400).json({ status: 'error', message: 'channel required' });
    await req.runWithTenant(async (q) => {
      await q(
        `INSERT INTO channel_reads (tenant_id, user_id, channel, last_read_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (tenant_id, user_id, channel) DO UPDATE SET last_read_at = now()`,
        [req.tenantId, req.user.userId, channel]
      );
    });
    res.status(200).json({ status: 'success' });
  } catch (e) { next(e); }
});

// ===== DIRECT MESSAGES =====
const StartDmSchema = z.object({ userId: z.string().uuid() });

router.get('/conversations', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT c.id, c.last_message_at,
                CASE WHEN c.user_a_id = $2 THEN c.user_b_id ELSE c.user_a_id END AS other_user_id,
                ou.first_name || ' ' || ou.last_name AS other_name,
                ou.email AS other_email,
                (SELECT dm.body FROM direct_messages dm WHERE dm.conversation_id = c.id ORDER BY dm.created_at DESC LIMIT 1) AS last_message,
                (SELECT count(*)::int FROM direct_messages dm
                  WHERE dm.conversation_id = c.id
                    AND dm.author_id <> $2
                    AND dm.created_at > COALESCE((SELECT last_read_at FROM conversation_reads cr WHERE cr.conversation_id = c.id AND cr.user_id = $2), '1970-01-01'::timestamptz)) AS unread
           FROM conversations c
           JOIN users ou ON ou.id = CASE WHEN c.user_a_id = $2 THEN c.user_b_id ELSE c.user_a_id END
          WHERE c.tenant_id = $1 AND (c.user_a_id = $2 OR c.user_b_id = $2)
          ORDER BY c.last_message_at DESC`,
        [req.tenantId, req.user.userId]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/conversations', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const parsed = StartDmSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'userId required' });
    const otherId = parsed.data.userId;
    if (otherId === req.user.userId) return res.status(400).json({ status: 'error', message: 'Cannot DM yourself' });
    const a = req.user.userId < otherId ? req.user.userId : otherId;
    const b = req.user.userId < otherId ? otherId : req.user.userId;
    const row = await req.runWithTenant(async (q) => {
      const u = await q('SELECT id FROM users WHERE id = $1 AND tenant_id = $2', [otherId, req.tenantId]);
      if (u.rows.length === 0) return { notFound: true };
      const r = await q(
        `INSERT INTO conversations (tenant_id, user_a_id, user_b_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (tenant_id, user_a_id, user_b_id) DO UPDATE SET last_message_at = conversations.last_message_at
         RETURNING id`,
        [req.tenantId, a, b]
      );
      return r.rows[0];
    });
    if (row.notFound) return res.status(404).json({ status: 'error', message: 'User not found' });
    res.status(200).json({ status: 'success', data: { id: row.id } });
  } catch (e) { next(e); }
});

router.get('/conversations/:id/messages', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const c = await q(
        'SELECT id FROM conversations WHERE id = $1 AND tenant_id = $2 AND (user_a_id = $3 OR user_b_id = $3)',
        [req.params.id, req.tenantId, req.user.userId]
      );
      if (c.rows.length === 0) return { notFound: true };
      const r = await q(
        `SELECT dm.id, dm.body, dm.created_at, dm.author_id,
                u.first_name || ' ' || u.last_name AS author_name
           FROM direct_messages dm JOIN users u ON u.id = dm.author_id
          WHERE dm.conversation_id = $1
          ORDER BY dm.created_at ASC LIMIT 200`,
        [req.params.id]
      );
      return r.rows;
    });
    if (rows.notFound) return res.status(404).json({ status: 'error', message: 'Conversation not found' });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});

router.post('/conversations/:id/messages', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    if (!body) return res.status(400).json({ status: 'error', message: 'body required' });
    const result = await req.runWithTenant(async (q) => {
      const c = await q(
        'SELECT id FROM conversations WHERE id = $1 AND tenant_id = $2 AND (user_a_id = $3 OR user_b_id = $3)',
        [req.params.id, req.tenantId, req.user.userId]
      );
      if (c.rows.length === 0) return { notFound: true };
      const r = await q(
        `INSERT INTO direct_messages (conversation_id, author_id, body)
         VALUES ($1, $2, $3) RETURNING id, body, created_at`,
        [req.params.id, req.user.userId, body]
      );
      await q('UPDATE conversations SET last_message_at = now() WHERE id = $1', [req.params.id]);
      return r.rows[0];
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Conversation not found' });
    res.status(201).json({ status: 'success', data: result });
  } catch (e) { next(e); }
});

router.post('/conversations/:id/read', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    await req.runWithTenant(async (q) => {
      const c = await q(
        'SELECT id FROM conversations WHERE id = $1 AND tenant_id = $2 AND (user_a_id = $3 OR user_b_id = $3)',
        [req.params.id, req.tenantId, req.user.userId]
      );
      if (c.rows.length === 0) return;
      await q(
        `INSERT INTO conversation_reads (conversation_id, user_id, last_read_at)
         VALUES ($1, $2, now())
         ON CONFLICT (conversation_id, user_id) DO UPDATE SET last_read_at = now()`,
        [req.params.id, req.user.userId]
      );
    });
    res.status(200).json({ status: 'success' });
  } catch (e) { next(e); }
});

// ===== UNREAD COUNTS =====
router.get('/unread', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      // announcements unread
      const ann = await q(
        `SELECT count(*)::int AS n FROM announcements a
          WHERE a.tenant_id = $1
            AND NOT EXISTS (SELECT 1 FROM announcement_reads ar WHERE ar.announcement_id = a.id AND ar.user_id = $2)`,
        [req.tenantId, req.user.userId]
      );
      // general channel unread
      const gen = await q(
        `SELECT count(*)::int AS n FROM messages m
          WHERE m.tenant_id = $1 AND m.channel = 'general'
            AND m.author_id <> $2
            AND m.created_at > COALESCE((SELECT last_read_at FROM channel_reads cr WHERE cr.tenant_id = $1 AND cr.user_id = $2 AND cr.channel = 'general'), '1970-01-01'::timestamptz)`,
        [req.tenantId, req.user.userId]
      );
      // DM unread
      const dm = await q(
        `SELECT COALESCE(sum((SELECT count(*)::int FROM direct_messages m
              WHERE m.conversation_id = c.id AND m.author_id <> $2
                AND m.created_at > COALESCE((SELECT last_read_at FROM conversation_reads cr WHERE cr.conversation_id = c.id AND cr.user_id = $2), '1970-01-01'::timestamptz))), 0)::int AS n
           FROM conversations c WHERE c.tenant_id = $1 AND (c.user_a_id = $2 OR c.user_b_id = $2)`,
        [req.tenantId, req.user.userId]
      );
      return { announcements: ann.rows[0].n, general: gen.rows[0].n, dms: dm.rows[0].n };
    });
    res.status(200).json({ status: 'success', data: result });
  } catch (e) { next(e); }
});


// ===== USERS FOR DM PICKER =====
router.get('/users', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const rows = await req.runWithTenant(async (q) => {
      const r = await q(
        `SELECT id, first_name || ' ' || last_name AS name, email
           FROM users WHERE tenant_id = $1 AND is_active = true AND id <> $2
          ORDER BY first_name, last_name`,
        [req.tenantId, req.user.userId]
      );
      return r.rows;
    });
    res.status(200).json({ status: 'success', data: rows });
  } catch (e) { next(e); }
});


// ===== EDIT MESSAGE =====
router.patch('/messages/:id', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    if (!body) return res.status(400).json({ status: 'error', message: 'body required' });
    const result = await req.runWithTenant(async (q) => {
      const m = await q('SELECT author_id, channel FROM messages WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      if (m.rows.length === 0) return { notFound: true };
      if (m.rows[0].author_id !== req.user.userId && req.user.role !== 'owner' && req.user.role !== 'admin') {
        return { forbidden: true };
      }
      const r = await q(
        `UPDATE messages SET body = $1, updated_at = now() WHERE id = $2 RETURNING id, body, channel, created_at, updated_at`,
        [body, req.params.id]
      );
      return { row: r.rows[0], channel: m.rows[0].channel };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Message not found' });
    if (result.forbidden) return res.status(403).json({ status: 'error', message: 'You can only edit your own messages' });
    emitToChannel(req.tenantId, result.channel, 'message:edited', result.row);
    res.status(200).json({ status: 'success', data: result.row });
  } catch (e) { next(e); }
});

// ===== DELETE MESSAGE (soft) =====
router.delete('/messages/:id', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      const m = await q('SELECT author_id, channel FROM messages WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
      if (m.rows.length === 0) return { notFound: true };
      if (m.rows[0].author_id !== req.user.userId && req.user.role !== 'owner' && req.user.role !== 'admin') {
        return { forbidden: true };
      }
      await q(`UPDATE messages SET body = '[deleted]', updated_at = now() WHERE id = $1`, [req.params.id]);
      return { channel: m.rows[0].channel };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Message not found' });
    if (result.forbidden) return res.status(403).json({ status: 'error', message: 'You can only delete your own messages' });
    emitToChannel(req.tenantId, result.channel, 'message:deleted', { id: req.params.id });
    res.status(200).json({ status: 'success' });
  } catch (e) { next(e); }
});

// ===== EDIT DM =====
router.patch('/conversations/:id/messages/:messageId', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    if (!body) return res.status(400).json({ status: 'error', message: 'body required' });
    const result = await req.runWithTenant(async (q) => {
      const m = await q('SELECT dm.author_id FROM direct_messages dm JOIN conversations c ON c.id = dm.conversation_id WHERE dm.id = $1 AND c.tenant_id = $2 AND (c.user_a_id = $3 OR c.user_b_id = $3)', [req.params.messageId, req.tenantId, req.user.userId]);
      if (m.rows.length === 0) return { notFound: true };
      if (m.rows[0].author_id !== req.user.userId && req.user.role !== 'owner' && req.user.role !== 'admin') {
        return { forbidden: true };
      }
      const r = await q(`UPDATE direct_messages SET body = $1 WHERE id = $2 RETURNING id, body, created_at`, [body, req.params.messageId]);
      return { row: r.rows[0], convId: req.params.id };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Message not found' });
    if (result.forbidden) return res.status(403).json({ status: 'error', message: 'You can only edit your own messages' });
    const conv = await req.runWithTenant(async (q) => (await q('SELECT user_a_id, user_b_id FROM conversations WHERE id = $1', [req.params.id])).rows[0]);
    if (conv) {
      emitToUser(req.tenantId, conv.user_a_id, 'dm:edited', { conversationId: req.params.id, message: result.row });
      emitToUser(req.tenantId, conv.user_b_id, 'dm:edited', { conversationId: req.params.id, message: result.row });
    }
    res.status(200).json({ status: 'success', data: result.row });
  } catch (e) { next(e); }
});

// ===== DELETE DM =====
router.delete('/conversations/:id/messages/:messageId', requireAuth, attachTenantContext, async (req, res, next) => {
  try {
    const result = await req.runWithTenant(async (q) => {
      const m = await q('SELECT dm.author_id FROM direct_messages dm JOIN conversations c ON c.id = dm.conversation_id WHERE dm.id = $1 AND c.tenant_id = $2 AND (c.user_a_id = $3 OR c.user_b_id = $3)', [req.params.messageId, req.tenantId, req.user.userId]);
      if (m.rows.length === 0) return { notFound: true };
      if (m.rows[0].author_id !== req.user.userId && req.user.role !== 'owner' && req.user.role !== 'admin') {
        return { forbidden: true };
      }
      await q(`UPDATE direct_messages SET body = '[deleted]' WHERE id = $1`, [req.params.messageId]);
      return { convId: req.params.id };
    });
    if (result.notFound) return res.status(404).json({ status: 'error', message: 'Message not found' });
    if (result.forbidden) return res.status(403).json({ status: 'error', message: 'You can only delete your own messages' });
    const conv = await req.runWithTenant(async (q) => (await q('SELECT user_a_id, user_b_id FROM conversations WHERE id = $1', [req.params.id])).rows[0]);
    if (conv) {
      emitToUser(req.tenantId, conv.user_a_id, 'dm:deleted', { conversationId: req.params.id, id: req.params.messageId });
      emitToUser(req.tenantId, conv.user_b_id, 'dm:deleted', { conversationId: req.params.id, id: req.params.messageId });
    }
    res.status(200).json({ status: 'success' });
  } catch (e) { next(e); }
});

export default router;





