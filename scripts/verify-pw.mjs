import pg from 'pg';
import argon2 from 'argon2';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");
const r = await c.query("SELECT id, password_hash FROM users WHERE email = 'benjambiaji@gmail.com'");
const u = r.rows[0];
console.log('user found:', !!u, '| id:', u?.id);
console.log('hash matches samy1212:', await argon2.verify(u.password_hash, 'samy1212'));
await c.end();
