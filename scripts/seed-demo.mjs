import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
const { query } = await import('../apps/api/src/config/db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;
const argon2 = (await import('argon2')).default;

const t = await query("INSERT INTO tenants (name) VALUES ('BS Supplies Demo') RETURNING id");
const tid = t.rows[0].id;
const hash = await argon2.hash('admin123', { type: argon2.argon2id });
await query(
  "INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active) VALUES ($1, $2, $3, 'Demo', 'Admin', 'owner', true)",
  [tid, 'admin@demo.local', hash]
);
console.log('');
console.log('=== LOGIN ===');
console.log('Business ID:', tid);
console.log('Email:      admin@demo.local');
console.log('Password:   admin123');
await pool.end();
