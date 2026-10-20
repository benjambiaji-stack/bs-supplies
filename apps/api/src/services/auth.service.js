import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'temporary_dev_secret_do_not_use_in_production';

export const registerUser = async (tenantId, email, password, firstName, lastName, role = 'owner') => {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const sql = `
    INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, tenant_id, email, first_name, last_name, role;
  `;
  const result = await query(sql, [tenantId, email, passwordHash, firstName, lastName, role]);
  return result.rows[0];
};

export const loginUser = async (email, password) => {
  const sql = `SELECT * FROM users WHERE email = $1`;
  const result = await query(sql, [email]);
  const user = result.rows[0];

  if (!user) {
    throw new Error('Invalid email or password');
  }

  const isValid = await argon2.verify(user.password_hash, password);
  if (!isValid) {
    throw new Error('Invalid email or password');
  }

  const token = jwt.sign(
    { userId: user.id, tenantId: user.tenant_id, role: user.role },
    JWT_SECRET,
    { expiresIn: '1d' }
  );

  return {
    token,
    user: {
      id: user.id,
      tenantId: user.tenant_id,
      email: user.email,
      firstName: user.first_name,
      role: user.role
    }
  };
};
