import { query } from '../config/db.js';

// We NEVER use string concatenation for SQL (to prevent SQL injection).
// We always use parameterized queries ($1).
export const createTenant = async (name) => {
  const sql = `
    INSERT INTO tenants (name)
    VALUES ($1)
    RETURNING id, name, created_at;
  `;
  const result = await query(sql, [name]);
  return result.rows[0];
};
