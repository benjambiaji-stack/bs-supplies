import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");
const r = await c.query("SELECT id, created_at, expires_at, revoked_at, revoked_reason FROM user_sessions ORDER BY created_at DESC LIMIT 10");
console.log('SESSIONS:');
r.rows.forEach(x => {
  const remainingDays = (new Date(x.expires_at) - Date.now()) / (1000*60*60*24);
  console.log(x.id.slice(0,8), '| created:', x.created_at.toISOString().slice(0,19), '| remaining:', remainingDays.toFixed(2), 'd | revoked_reason:', x.revoked_reason || 'NULL');
});

console.log('');
console.log('USERS (is_active):');
const u = await c.query("SELECT id, email, is_active FROM users WHERE email = 'benjambiaji@gmail.com'");
u.rows.forEach(x => console.log(x.id.slice(0,8), '|', x.email, '| active:', x.is_active));

console.log('');
console.log('LOGIN_HISTORY last 10:');
const l = await c.query("SELECT email_attempted, success, failure_reason, created_at FROM login_history WHERE email_attempted = 'benjambiaji@gmail.com' ORDER BY created_at DESC LIMIT 10");
l.rows.forEach(x => console.log(x.created_at.toISOString().slice(0,19), '| success:', x.success, '| reason:', x.failure_reason || '-'));

await c.end();
