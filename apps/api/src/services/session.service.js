import { query } from '../config/db.js';
import { withTenantContext } from '../config/tenant-db.js';
import { logger } from '../utils/logger.js';
import {
  generateRefreshToken,
  hashRefreshToken,
  extractTenantIdFromRefreshToken,
} from '../utils/refresh-token.js';
import env from '../config/env.js';

const SESSION_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
const ROTATE_AT_REMAINING_MS = SESSION_TTL_MS / 2;

export async function createSession({ userId, tenantId, userAgent, ipAddress }) {
  const refreshToken = generateRefreshToken(tenantId);
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const sessionId = await withTenantContext(tenantId, async (q) => {
    const r = await q(
      `INSERT INTO user_sessions (user_id, tenant_id, refresh_token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [userId, tenantId, tokenHash, userAgent || null, ipAddress || null, expiresAt]
    );
    return r.rows[0].id;
  });
  return { sessionId, refreshToken, expiresAt };
}

export async function validateAndRotateRefresh({ refreshToken, userAgent, ipAddress }) {
  const tenantId = extractTenantIdFromRefreshToken(refreshToken);
  if (!tenantId) {
    const err = new Error('Invalid refresh token'); err.code = 'invalid'; throw err;
  }
  const tokenHash = hashRefreshToken(refreshToken);

  return await withTenantContext(tenantId, async (q) => {
    const result = await q(
      `SELECT id, user_id, tenant_id, expires_at, revoked_at, revoked_reason, ip_address, user_agent
       FROM user_sessions WHERE refresh_token_hash = $1`,
      [tokenHash]
    );
    if (result.rows.length === 0) {
      const err = new Error('Invalid refresh token'); err.code = 'invalid'; throw err;
    }
    const session = result.rows[0];

    if (session.revoked_at) {
      // A previously ROTATED token is not theft — it was legitimately used once.
      // Reject as 'invalid' so the client can retry with the newer cookie if it has one.
      if (session.revoked_reason === 'rotated') {
        const err = new Error('Refresh token already rotated');
        err.code = 'invalid';
        throw err;
      }
      const sameIp = session.ip_address && ipAddress && session.ip_address === ipAddress;
      const sameUa = session.user_agent && userAgent && session.user_agent === userAgent;
      const suspicious = !sameIp || !sameUa;
      logger.warn('refresh_token_reuse_detected', {
        userId: session.user_id, tenantId: session.tenant_id,
        attemptedSessionId: session.id, suspicious,
      });
      if (suspicious) {
        await q(
          `UPDATE user_sessions
           SET revoked_at = now(), revoked_reason = 'theft_detected'
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [session.user_id]
        );
      }
      const err = new Error('Refresh token reuse detected'); err.code = 'theft'; throw err;
    }

    if (new Date(session.expires_at) < new Date()) {
      const err = new Error('Refresh token expired'); err.code = 'expired'; throw err;
    }

    const userResult = await q(
      `SELECT id, role FROM users WHERE id = $1 AND tenant_id = $2 AND is_active = true`,
      [session.user_id, session.tenant_id]
    );
    if (userResult.rows.length === 0) {
      const err = new Error('User no longer active'); err.code = 'invalid'; throw err;
    }
    const user = userResult.rows[0];

    const remaining = new Date(session.expires_at).getTime() - Date.now();
    if (remaining > ROTATE_AT_REMAINING_MS) {
      return {
        sessionId: session.id,
        userId: user.id,
        tenantId: session.tenant_id,
        role: user.role,
        newRefreshToken: refreshToken,
      };
    }

    await q(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'rotated' WHERE id = $1`,
      [session.id]
    );
    const newRefreshToken = generateRefreshToken(session.tenant_id);
    const newHash = hashRefreshToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const inserted = await q(
      `INSERT INTO user_sessions (user_id, tenant_id, refresh_token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [session.user_id, session.tenant_id, newHash, userAgent || null, ipAddress || null, expiresAt]
    );
    return {
      sessionId: inserted.rows[0].id,
      userId: user.id,
      tenantId: session.tenant_id,
      role: user.role,
      newRefreshToken,
    };
  });
}

export async function revokeSessionByToken(refreshToken) {
  if (!refreshToken) return false;
  const tenantId = extractTenantIdFromRefreshToken(refreshToken);
  if (!tenantId) return false;
  const tokenHash = hashRefreshToken(refreshToken);
  return await withTenantContext(tenantId, async (q) => {
    const result = await q(
      `UPDATE user_sessions
       SET revoked_at = now(), revoked_reason = 'logout'
       WHERE refresh_token_hash = $1 AND revoked_at IS NULL
       RETURNING id`,
      [tokenHash]
    );
    return result.rows.length > 0;
  });
}

export async function recordLoginAttempt({
  userId, tenantId, emailAttempted, success, failureReason, ipAddress, userAgent,
}) {
  try {
    await query(
      `INSERT INTO login_history
         (user_id, tenant_id, email_attempted, success, failure_reason, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId || null, tenantId || null, emailAttempted, success,
       failureReason || null, ipAddress || null, userAgent || null]
    );
  } catch (err) {
    logger.error('login_history_write_failed', { message: err.message });
  }
}

