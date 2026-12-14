import { Router } from 'express';
import { z } from 'zod';
import { registerUser, loginUser, refreshAccessToken } from '../services/auth.service.js';
import {
  validateAndRotateRefresh,
  revokeSessionByToken,
} from '../services/session.service.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { setRefreshCookie, clearRefreshCookie, readRefreshCookie } from '../utils/cookies.js';
import { isValidRefreshTokenFormat } from '../utils/refresh-token.js';
import { logAudit } from '../services/audit.service.js';
import env from '../config/env.js';

const router = Router();

const verifyOrigin = (req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next();
  if (env.CORS_ORIGINS.includes(origin)) return next();
  return res.status(403).json({ status: 'error', message: 'Origin not allowed' });
};

const LoginSchema = z.object({
  tenantId: z.string().min(1, 'Business ID required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password required'),
});

const CreateUserSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z
    .enum(['owner', 'admin', 'manager', 'seller', 'storekeeper', 'accountant'])
    .optional()
    .default('seller'),
  branchId: z.string().uuid().optional().nullable(),
});

const SignupSchema = z.object({
  businessName: z.string().min(2).max(255),
  slug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and dashes'),
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.post('/login', async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: parsed.error.errors,
      });
    }
    const { tenantId, email, password } = parsed.data;

    const { query } = await import('../config/db.js');
    let resolvedTenantId = tenantId;
    if (!UUID_RE.test(tenantId)) {
      const t = await query('SELECT id FROM tenants WHERE slug = $1', [tenantId]);
      if (t.rows.length === 0) {
        return res.status(401).json({ status: 'error', message: 'Invalid email or password' });
      }
      resolvedTenantId = t.rows[0].id;
    }

    const authData = await loginUser({
      tenantId: resolvedTenantId,
      email,
      password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    setRefreshCookie(res, authData.refreshToken);

    res.status(200).json({
      status: 'success',
      data: { token: authData.accessToken, user: authData.user },
    });
  } catch (error) {
    if (
      error.message === 'Invalid email or password' ||
      error.message === 'Account is inactive'
    ) {
      return res
        .status(401)
        .json({ status: 'error', message: 'Invalid email or password' });
    }
    next(error);
  }
});

router.post('/refresh', verifyOrigin, async (req, res, next) => {
  try {
    const refreshToken = readRefreshCookie(req);
    if (!refreshToken) {
      return res.status(401).json({ status: 'error', message: 'No refresh token' });
    }
    if (!isValidRefreshTokenFormat(refreshToken)) {
      clearRefreshCookie(res);
      return res.status(401).json({ status: 'error', message: 'Invalid refresh token' });
    }
    const rotated = await validateAndRotateRefresh({
      refreshToken,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    const newAccessToken = await refreshAccessToken({
      userId: rotated.userId,
      tenantId: rotated.tenantId,
      role: rotated.role,
      sessionId: rotated.sessionId,
    });
    setRefreshCookie(res, rotated.newRefreshToken);
    res.status(200).json({ status: 'success', data: { token: newAccessToken } });
  } catch (error) {
    clearRefreshCookie(res);
    if (error.code === 'invalid') {
      return res.status(401).json({ status: 'error', message: 'Invalid refresh token' });
    }
    if (error.code === 'expired') {
      return res.status(401).json({ status: 'error', message: 'Refresh token expired' });
    }
    if (error.code === 'theft') {
      return res
        .status(401)
        .json({ status: 'error', message: 'Session terminated due to suspicious activity' });
    }
    next(error);
  }
});

router.post('/logout', verifyOrigin, async (req, res, next) => {
  try {
    const refreshToken = readRefreshCookie(req);
    if (refreshToken && isValidRefreshTokenFormat(refreshToken)) {
      await revokeSessionByToken(refreshToken);
    }
    clearRefreshCookie(res);
    res.status(200).json({ status: 'success', message: 'Logged out' });
  } catch {
    clearRefreshCookie(res);
    res.status(200).json({ status: 'success', message: 'Logged out' });
  }
});

router.post('/create-user', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: parsed.error.errors,
      });
    }
    const { email, password, firstName, lastName, role, branchId } = parsed.data;
    const tenantId = req.user.tenantId;

    const newUser = await registerUser(tenantId, email, password, firstName, lastName, role);

    if (branchId) {
      const { withTenantContext } = await import('../config/tenant-db.js');
      await withTenantContext(tenantId, (q) =>
        q('UPDATE users SET branch_id = $1 WHERE id = $2 AND tenant_id = $3', [branchId, newUser.id, tenantId])
      );
    }

    await logAudit({
      tenantId,
      userId: req.user.userId,
      action: 'user.created',
      entityType: 'user',
      entityId: newUser.id,
      beforeData: null,
      afterData: newUser,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      requestId: req.id,
    });

    res.status(201).json({ status: 'success', data: newUser });
  } catch (error) {
    if (error.code === '23505') {
      return res
        .status(409)
        .json({ status: 'error', message: 'Email already exists for this business' });
    }
    next(error);
  }
});

router.get('/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { withTenantContext } = await import('../config/tenant-db.js');
    const rows = await withTenantContext(req.user.tenantId, async (q) => {
      const r = await q(
        `SELECT id, email, first_name, last_name, role, is_active, created_at, branch_id
           FROM users WHERE tenant_id = $1 ORDER BY created_at DESC`,
        [req.user.tenantId]
      );
      return r.rows;
    });
    res.status(200).json({
      status: 'success',
      data: rows.map((u) => ({
        id: u.id,
        email: u.email,
        firstName: u.first_name,
        lastName: u.last_name,
        role: u.role,
        isActive: u.is_active,
        createdAt: u.created_at,
        branchId: u.branch_id,
      })),
    });
  } catch (error) { next(error); }
});

router.post('/signup', async (req, res, next) => {
  try {
    const provided = req.header('X-Tenant-Request-Key');
    if (!provided || provided !== process.env.TENANT_REQUEST_KEY) {
      return res.status(403).json({ status: 'error', message: 'Invalid request key' });
    }
    const parsed = SignupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    }
    const { businessName, slug, email, password, firstName, lastName } = parsed.data;

    const { query } = await import('../config/db.js');
    const tenant = (await query(
      'INSERT INTO tenants (name, slug) VALUES ($1, $2) RETURNING id, name, slug',
      [businessName, slug]
    )).rows[0];

    const newUser = await registerUser(tenant.id, email, password, firstName, lastName, 'owner');

    const { withTenantContext } = await import('../config/tenant-db.js');
    const { seedRolesForTenant } = await import('../services/role-seed.service.js');
    await withTenantContext(tenant.id, (q) => seedRolesForTenant(q, tenant.id));

    const authData = await loginUser({
      tenantId: tenant.id, email, password,
      userAgent: req.headers['user-agent'], ipAddress: req.ip,
    });
    setRefreshCookie(res, authData.refreshToken);

    await logAudit({
      tenantId: tenant.id, userId: newUser.id,
      action: 'tenant.created', entityType: 'tenant', entityId: tenant.id,
      beforeData: null, afterData: tenant,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });

    res.status(201).json({
      status: 'success',
      data: { token: authData.accessToken, user: authData.user, tenant },
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ status: 'error', message: 'Email or Business ID already exists' });
    }
    next(error);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = ChangePasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Validation failed', errors: parsed.error.errors });
    const { currentPassword, newPassword } = parsed.data;
    const { query } = await import('../config/db.js');
    const argon2 = (await import('argon2')).default;
    const u = await query('SELECT password_hash FROM users WHERE id = $1 AND tenant_id = $2', [req.user.userId, req.user.tenantId]);
    if (u.rows.length === 0) return res.status(404).json({ status: 'error', message: 'User not found' });
    const ok = await argon2.verify(u.rows[0].password_hash, currentPassword);
    if (!ok) return res.status(401).json({ status: 'error', message: 'Current password is incorrect' });
    const hash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await query('UPDATE users SET password_hash = $1 WHERE id = $2 AND tenant_id = $3', [hash, req.user.userId, req.user.tenantId]);
    await logAudit({
      tenantId: req.user.tenantId, userId: req.user.userId,
      action: 'user.password_changed', entityType: 'user', entityId: req.user.userId,
      beforeData: null, afterData: { changedAt: new Date().toISOString() },
      ipAddress: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
    res.status(200).json({ status: 'success', message: 'Password changed' });
  } catch (e) { next(e); }
});

export default router;
