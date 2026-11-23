import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import env from '../config/env.js';
import { createSession, recordLoginAttempt } from './session.service.js';

export const registerUser = async (
  tenantId,
  email,
  password,
  firstName,
  lastName,
  role = 'owner'
) => {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const sql = `
    INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, tenant_id, email, first_name, last_name, role;
  `;
  const result = await query(sql, [tenantId, email, passwordHash, firstName, lastName, role]);
  return result.rows[0];
};

/**
 * Authenticate a user, create a session, and return an access token + refresh token.
 *
 * Every attempt (success or failure) is written to login_history.
 *
 * @param {object} params
 * @param {string} params.tenantId
 * @param {string} params.email
 * @param {string} params.password
 * @param {string} [params.userAgent]
 * @param {string} [params.ipAddress]
 * @returns {Promise<{accessToken: string, refreshToken: string, user: object}>}
 */
export const loginUser = async ({ tenantId, email, password, userAgent, ipAddress }) => {
  const sql = `SELECT * FROM users WHERE tenant_id = $1 AND email = $2`;
  const result = await query(sql, [tenantId, email]);
  const user = result.rows[0];

  // Case: user not found
  if (!user) {
    await recordLoginAttempt({
      userId: null,
      tenantId,
      emailAttempted: email,
      success: false,
      failureReason: 'user_not_found',
      ipAddress,
      userAgent,
    });
    throw new Error('Invalid email or password');
  }

  // Case: user inactive
  if (!user.is_active) {
    await recordLoginAttempt({
      userId: user.id,
      tenantId,
      emailAttempted: email,
      success: false,
      failureReason: 'inactive',
      ipAddress,
      userAgent,
    });
    throw new Error('Account is inactive');
  }

  // Case: wrong password
  const isValid = await argon2.verify(user.password_hash, password);
  if (!isValid) {
    await recordLoginAttempt({
      userId: user.id,
      tenantId,
      emailAttempted: email,
      success: false,
      failureReason: 'invalid_password',
      ipAddress,
      userAgent,
    });
    throw new Error('Invalid email or password');
  }

  // Success: create session and issue tokens
  const session = await createSession({
    userId: user.id,
    tenantId: user.tenant_id,
    userAgent,
    ipAddress,
  });

  const accessToken = jwt.sign(
    {
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      sessionId: session.sessionId,
    },
    env.JWT_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL }
  );

  await recordLoginAttempt({
    userId: user.id,
    tenantId: user.tenant_id,
    emailAttempted: email,
    success: true,
    failureReason: null,
    ipAddress,
    userAgent,
  });

  return {
    accessToken,
    refreshToken: session.refreshToken,
    user: {
      id: user.id,
      tenantId: user.tenant_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
    },
  };
};

/**
 * Issue a new access token after validating a refresh token.
 */
export const refreshAccessToken = async ({ userId, tenantId, role, sessionId }) => {
  return jwt.sign(
    { userId, tenantId, role, sessionId },
    env.JWT_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL }
  );
};