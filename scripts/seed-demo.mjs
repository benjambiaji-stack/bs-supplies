import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
import pg from 'pg';
const { Client } = pg;

const client = new Client({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

await client.connect();
const query = (text, params) => client.query(text, params);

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
await client.end();
