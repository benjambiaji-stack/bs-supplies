import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });
import pg from 'pg';
const { Client } = pg;

// REPLACE THESE WITH YOUR RENDER DATABASE CREDENTIALS
const client = new Client({
  host: 'dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com',
  port: 5432,
  database: 'bs_supplies_db',
  user: 'bs_supplies_db_user',
  password: 'npvxPcXgCwEiwmcsAxb0Qtsgkf59duB1', // The password from your screenshot
  ssl: { rejectUnauthorized: false }
});

await client.connect();
const query = (text, params) => client.query(text, params);
const argon2 = (await import('argon2')).default;

const name = 'BS Company';
const email = 'benjambiaji@gmail.com';
const password = 'samy1212';

let t = (await query('SELECT id FROM tenants WHERE name = $1', [name])).rows[0];
if (!t) {
  t = (await query('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [name])).rows[0];
}
const tid = t.id;

const hash = await argon2.hash(password, { type: argon2.argon2id });
await query(
  "INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active) VALUES ($1,$2,$3,'BS','Admin','owner',true) ON CONFLICT (tenant_id, email) DO UPDATE SET password_hash = $3",
  [tid, email, hash]
);

console.log('SUCCESS!');
console.log('TENANT_ID=' + tid);
console.log('EMAIL=' + email);
console.log('PASSWORD=' + password);
await client.end();
