import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");

console.log('--- Users with duplicate email ---');
const dup = await c.query(`
  SELECT email, count(*)::int AS n
  FROM users GROUP BY email HAVING count(*) > 1
`);
console.log(dup.rows);

console.log('--- Constraints on users table ---');
const con = await c.query(`
  SELECT conname, pg_get_constraintdef(oid) AS def
  FROM pg_constraint
  WHERE conrelid = 'users'::regclass AND contype IN ('u', 'p', 'f')
  ORDER BY conname
`);
con.rows.forEach(r => console.log(r.conname, '|', r.def));

console.log('--- All benjambiaji rows: hash prefix + created_at ---');
const u = await c.query(`
  SELECT id, created_at, left(password_hash, 30) AS hash_prefix, is_active
  FROM users WHERE email = 'benjambiaji@gmail.com' ORDER BY created_at
`);
u.rows.forEach(r => console.log(r.id.slice(0,8), '|', r.created_at, '|', r.hash_prefix, '| active:', r.is_active));

await c.end();
