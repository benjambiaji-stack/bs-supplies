// Session lifecycle: create, validate-refresh, rotate, revoke, theft-detect.
//
// Refresh token flow (OAuth 2.0 BCP — refresh token rotation with reuse detection):
//   1. Login:   create session row with hash of new refresh token
//   2. Refresh: look up by hash → if valid: revoke old row, create new row
//                if the old row was ALREADY revoked: THEFT → revoke all user's sessions
//   3. Logout:  revoke current session

import { query } from '../config/db.js';
import { logger } from '../utils/logger.js';
import {
  generateRefreshToken,
  hashRefreshToken,
} from '../utils/refresh-token.js';
import env from '../config/env.js';

const SESSION_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Create a new session for a user after successful login.
 * Returns { sessionId, refreshToken } — the raw token must be sent to the
 * client in an HttpOnly cookie, NEVER in the response body.
 */
export async function createSession({ userId, tenantId, userAgent, ipAddress }) {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const result = await query(
    `INSERT INTO user_sessions
       (user_id, tenant_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [userId, tenantId, tokenHash, userAgent || null, ipAddress || null, expiresAt]
  );

  return {
    sessionId: result.rows[0].id,
    refreshToken,
    expiresAt,
  };
}

/**
 * Validate a refresh token and rotate it.
 * Returns { sessionId, userId, tenantId, role, newRefreshToken } or throws.
 *
 * Throws errors with `.code` set to one of:
 *   'invalid'      — token not found or malformed
 *   'expired'      — session past expires_at
 *   'revoked'      — session explicitly revoked (theft detection fires)
 *   'theft'        — a revoked token was reused — all sessions revoked
 */
export async function validateAndRotateRefresh({ refreshToken, userAgent, ipAddress }) {
  const tokenHash = hashRefreshToken(refreshToken);

  const result = await query(
    `SELECT id, user_id, tenant_id, expires_at, revoked_at
     FROM user_sessions
     WHERE refresh_token_hash = $1`,
    [tokenHash]
  );

  if (result.rows.length === 0) {
    const err = new Error('Invalid refresh token');
    err.code = 'invalid';
    throw err;
  }

  const session = result.rows[0];

  // Theft detection: revoked token was used. Revoke ALL sessions for this user.
  if (session.revoked_at) {
    await query(
      `UPDATE user_sessions
       SET revoked_at = now(), revoked_reason = 'theft_detected'
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [session.user_id]
    );
    logger.warn('refresh_token_theft_detected', {
      userId: session.user_id,
      tenantId: session.tenant_id,
      attemptedSessionId: session.id,
    });
    const err = new Error('Refresh token reuse detected');
    err.code = 'theft';
    throw err;
  }

  // Expired?
  if (new Date(session.expires_at) < new Date()) {
    const err = new Error('Refresh token expired');
    err.code = 'expired';
    throw err;
  }

  // Get user for role (to embed in new access token)
  const userResult = await query(
    `SELECT id, role FROM users WHERE id = $1 AND tenant_id = $2 AND is_active = true`,
    [session.user_id, session.tenant_id]
  );

  if (userResult.rows.length === 0) {
    const err = new Error('User no longer active');
    err.code = 'invalid';
    throw err;
  }

  const user = userResult.rows[0];

  // Rotate: revoke old, create new
  await query(
    `UPDATE user_sessions
     SET revoked_at = now(), revoked_reason = 'rotated'
     WHERE id = $1`,
    [session.id]
  );

  const newRefreshToken = generateRefreshToken();
  const newHash = hashRefreshToken(newRefreshToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const inserted = await query(
    `INSERT INTO user_sessions
       (user_id, tenant_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      session.user_id,
      session.tenant_id,
      newHash,
      userAgent || null,
      ipAddress || null,
      expiresAt,
    ]
  );

  return {
    sessionId: inserted.rows[0].id,
    userId: user.id,
    tenantId: session.tenant_id,
    role: user.role,
    newRefreshToken,
  };
}

/**
 * Revoke a single session by its raw refresh token.
 * Returns true if a session was revoked, false if token was already revoked
 * or not found. Idempotent.
 */
export async function revokeSessionByToken(refreshToken) {
  if (!refreshToken) return false;
  const tokenHash = hashRefreshToken(refreshToken);

  const result = await query(
    `UPDATE user_sessions
     SET revoked_at = now(), revoked_reason = 'logout'
     WHERE refresh_token_hash = $1 AND revoked_at IS NULL
     RETURNING id`,
    [tokenHash]
  );

  return result.rows.length > 0;
}

/**
 * Record a login attempt (success or failure) to login_history.
 */
export async function recordLoginAttempt({
  userId,
  tenantId,
  emailAttempted,
  success,
  failureReason,
  ipAddress,
  userAgent,
}) {
  try {
    await query(
      `INSERT INTO login_history
         (user_id, tenant_id, email_attempted, success, failure_reason, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId || null,
        tenantId || null,
        emailAttempted,
        success,
        failureReason || null,
        ipAddress || null,
        userAgent || null,
      ]
    );
  } catch (err) {
    // Never let audit logging break the login flow
    logger.error('login_history_write_failed', { message: err.message });
  }
}