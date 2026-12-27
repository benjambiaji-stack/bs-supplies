import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();

const r = await c.query("SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('users', 'tenants', 'user_sessions', 'login_history')");
r.rows.forEach(row => console.log(row.relname, '| RLS:', row.relrowsecurity, '| FORCE:', row.relforcerowsecurity));

console.log('');
console.log('--- Test: can bs_app see the user without tenant context? ---');
const q = await c.query("SELECT id, email FROM users WHERE email = 'benjambiaji@gmail.com'");
console.log('rows without context:', q.rows.length);

console.log('--- Test: with tenant context set ---');
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");
const q2 = await c.query("SELECT id, email FROM users WHERE email = 'benjambiaji@gmail.com'");
console.log('rows with context:', q2.rows.length);

await c.end();
