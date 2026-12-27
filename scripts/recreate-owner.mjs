import pg from 'pg';
import argon2 from 'argon2';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();

const TID = 'ccf750a5-3188-4893-9962-3cb0302e27d0';
const NEW_SLUG = 'mycompany';
const NEW_NAME = 'My Company';
const EMAIL = 'benjambiaji@gmail.com';
const PASSWORD = 'samy1212';

// 1. Rename tenant slug + name
await c.query('UPDATE tenants SET slug = $1, name = $2 WHERE id = $3', [NEW_SLUG, NEW_NAME, TID]);
console.log('1. Tenant renamed: slug=' + NEW_SLUG + ', name=' + NEW_NAME);

// 2. Delete stray benjambiaji users in other tenants
const del = await c.query('DELETE FROM users WHERE email = $1 AND tenant_id <> $2 RETURNING id', [EMAIL, TID]);
console.log('2. Deleted stray users in other tenants:', del.rowCount);

// 3. Find or create user in this tenant
const existing = await c.query('SELECT id FROM users WHERE tenant_id = $1 AND email = $2', [TID, EMAIL]);
const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id });

if (existing.rows.length === 0) {
  const r = await c.query(
    "INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active) VALUES ($1, $2, $3, 'Ben', 'Jambiaji', 'owner', true) RETURNING id",
    [TID, EMAIL, hash]
  );
  console.log('3. Inserted new owner:', r.rows[0].id);
} else {
  await c.query('UPDATE users SET password_hash = $1, is_active = true, role = $2 WHERE id = $3', [hash, 'owner', existing.rows[0].id]);
  console.log('3. Updated existing user:', existing.rows[0].id);
}

// 4. Verify
const v = await c.query('SELECT id, email, role, is_active FROM users WHERE tenant_id = $1 AND email = $2', [TID, EMAIL]);
console.log('4. Verify:', v.rows);
const t = await c.query('SELECT id, name, slug FROM tenants WHERE id = $1', [TID]);
console.log('5. Tenant:', t.rows);

await c.end();
console.log('DONE — login with Business ID: mycompany / ' + EMAIL + ' / ' + PASSWORD);
