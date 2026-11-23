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
import env from '../config/env.js';

const router = Router();

// CSRF guard for cookie-bearing endpoints: verify Origin header is in our allow-list.
// Prevents CSRF attacks even though SameSite=Strict already blocks most cases.
const verifyOrigin = (req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next(); // non-browser clients (curl) don't send Origin — allowed
  if (env.CORS_ORIGINS.includes(origin)) return next();
  return res.status(403).json({
    status: 'error',
    message: 'Origin not allowed',
  });
};

const LoginSchema = z.object({
  tenantId: z.string().uuid('tenantId must be a valid UUID'),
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
});

// POST /api/v1/auth/login — tenant-scoped login. Sets HttpOnly refresh cookie.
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
    const authData = await loginUser({
      tenantId,
      email,
      password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    setRefreshCookie(res, authData.refreshToken);

    res.status(200).json({
      status: 'success',
      data: {
        token: authData.accessToken,
        user: authData.user,
      },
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

// POST /api/v1/auth/refresh — read cookie, validate, rotate, issue new access token.
router.post('/refresh', verifyOrigin, async (req, res, next) => {
  try {
    const refreshToken = readRefreshCookie(req);
    if (!refreshToken) {
      return res
        .status(401)
        .json({ status: 'error', message: 'No refresh token' });
    }

    if (!isValidRefreshTokenFormat(refreshToken)) {
      clearRefreshCookie(res);
      return res
        .status(401)
        .json({ status: 'error', message: 'Invalid refresh token' });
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

    res.status(200).json({
      status: 'success',
      data: { token: newAccessToken },
    });
  } catch (error) {
    // Clear the cookie on ANY refresh failure — the token is no longer useful.
    clearRefreshCookie(res);

    if (error.code === 'invalid') {
      return res
        .status(401)
        .json({ status: 'error', message: 'Invalid refresh token' });
    }
    if (error.code === 'expired') {
      return res
        .status(401)
        .json({ status: 'error', message: 'Refresh token expired' });
    }
    if (error.code === 'theft') {
      return res.status(401).json({
        status: 'error',
        message: 'Session terminated due to suspicious activity',
      });
    }
    next(error);
  }
});

// POST /api/v1/auth/logout — revoke current session and clear cookie. Idempotent.
router.post('/logout', verifyOrigin, async (req, res, next) => {
  try {
    const refreshToken = readRefreshCookie(req);
    if (refreshToken && isValidRefreshTokenFormat(refreshToken)) {
      await revokeSessionByToken(refreshToken);
    }
    clearRefreshCookie(res);
    res.status(200).json({ status: 'success', message: 'Logged out' });
  } catch (error) {
    // Logout should never fail visibly — clear cookie and succeed regardless
    clearRefreshCookie(res);
    res.status(200).json({ status: 'success', message: 'Logged out' });
  }
});

// POST /api/v1/auth/create-user — admin-only.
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
    const { email, password, firstName, lastName, role } = parsed.data;
    const tenantId = req.user.tenantId;

    const newUser = await registerUser(
      tenantId,
      email,
      password,
      firstName,
      lastName,
      role
    );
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

export default router;