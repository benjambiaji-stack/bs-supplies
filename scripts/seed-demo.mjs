import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;
const argon2 = (await import('argon2')).default;

const name = 'BS Supplies Demo';
const email = 'admin@demo.local';
let t = (await query('SELECT id FROM tenants WHERE name = $1', [name])).rows[0];
if (!t) {
  t = (await query('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [name])).rows[0];
}
const tid = t.id;
const exists = (await query('SELECT id FROM users WHERE tenant_id = $1 AND email = $2', [tid, email])).rows[0];
if (!exists) {
  const hash = await argon2.hash('admin123', { type: argon2.argon2id });
  await query(
    "INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active) VALUES ($1,$2,$3,'Demo','Admin','owner',true)",
    [tid, email, hash]
  );
}
console.log('TENANT_ID=' + tid);
console.log('EMAIL=' + email);
console.log('PASSWORD=admin123');
await pool.end();
