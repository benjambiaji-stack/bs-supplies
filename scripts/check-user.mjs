import pg from 'pg';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
await c.query("SET app.tenant_id = 'ccf750a5-3188-4893-9962-3cb0302e27d0'");
const r = await c.query("SELECT id, email, role, is_active, created_at FROM users WHERE email = 'benjambiaji@gmail.com'");
console.log(r.rows);
const s = await c.query("SELECT count(*)::int AS sessions, count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked FROM user_sessions WHERE user_id = $1", [r.rows[0]?.id]);
console.log('SESSIONS:', s.rows[0]);
await c.end();
