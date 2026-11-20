import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import env from '../config/env.js';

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

export const loginUser = async (tenantId, email, password) => {
  // S4 fix: scoped to tenantId so cross-tenant auth is impossible.
  const sql = `SELECT * FROM users WHERE tenant_id = $1 AND email = $2`;
  const result = await query(sql, [tenantId, email]);
  const user = result.rows[0];

  if (!user) throw new Error('Invalid email or password');
  if (!user.is_active) throw new Error('Account is inactive');

  const isValid = await argon2.verify(user.password_hash, password);
  if (!isValid) throw new Error('Invalid email or password');

  const token = jwt.sign(
    { userId: user.id, tenantId: user.tenant_id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL }
  );

  return {
    token,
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