import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
process.env.PGHOST = 'dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com';
process.env.PGPORT = '5432';
process.env.PGDATABASE = 'bs_supplies_db';
process.env.PGUSER = 'bs_supplies_db_user';
process.env.PGPASSWORD = 'npvxPcXgCwEiwmcsAxbOQtsgkf59duB1';
process.env.NODE_ENV = 'production';

import pg from 'pg';
const { Client } = pg;
const c = new Client({
  host: 'dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com',
  port: 5432,
  database: 'bs_supplies_db',
  user: 'bs_supplies_db_user',
  password: 'npvxPcXgCwEiwmcsAxbOQtsgkf59duB1',
  ssl: { rejectUnauthorized: false },
});
await c.connect();

// 1. Find tenant by slug
const t = await c.query("SELECT id FROM tenants WHERE slug = 'bssupplies'");
console.log('1. Tenant from slug bssupplies:', t.rows);

if (t.rows.length === 0) { console.log('NO TENANT — slug bssupplies missing'); await c.end(); process.exit(1); }
const tid = t.rows[0].id;

// 2. Find user
const u = await c.query("SELECT id, email, is_active, left(password_hash, 30) AS hash_prefix FROM users WHERE tenant_id = $1 AND email = $2", [tid, 'benjambiaji@gmail.com']);
console.log('2. User:', u.rows);

if (u.rows.length === 0) { console.log('NO USER in this tenant'); await c.end(); process.exit(1); }

// 3. Verify password
const argon2 = (await import('argon2')).default;
const ok = await argon2.verify(u.rows[0].password_hash, 'samy1212');
console.log('3. Password hash matches samy1212:', ok);

await c.end();
