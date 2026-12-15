import pg from 'pg';
import argon2 from 'argon2';
const { Client } = pg;
const c = new Client({
  connectionString: 'postgresql://bs_supplies_db_user:npvxPcXgCwEiwmcsAxbOQtsgkf59duB1@dpg-dcam8au8bjmc73aku590-a.frankfurt-postgres.render.com/bs_supplies_db',
  ssl: { rejectUnauthorized: false },
});
await c.connect();
const TID = 'ccf750a5-3188-4893-9962-3cb0302e27d0';
await c.query("SET app.tenant_id = '" + TID + "'");

console.log('1. Listing current benjambiaji rows:');
const all = await c.query("SELECT id, created_at FROM users WHERE email = 'benjambiaji@gmail.com' ORDER BY created_at");
all.rows.forEach(r => console.log('  ', r.id, '|', r.created_at));

const keep = all.rows[all.rows.length - 1];  // newest
console.log('2. Keeping:', keep.id, '— deleting other', all.rows.length - 1, 'rows');

// Delete sessions, login history, audit references — any FK deps first
const otherIds = all.rows.slice(0, -1).map(r => r.id);
for (const id of otherIds) {
  await c.query('DELETE FROM user_sessions WHERE user_id = $1', [id]);
  await c.query('DELETE FROM user_preferences WHERE user_id = $1', [id]);
  await c.query('DELETE FROM user_roles WHERE user_id = $1', [id]);
  await c.query('UPDATE audit_logs SET user_id = $1 WHERE user_id = $2', [keep.id, id]);
  await c.query('UPDATE sales SET user_id = $1 WHERE user_id = $2', [keep.id, id]);
  await c.query('UPDATE stock_movements SET user_id = $1 WHERE user_id = $2', [keep.id, id]);
  await c.query('DELETE FROM users WHERE id = $1', [id]);
}
console.log('3. Deleted', otherIds.length, 'duplicate user rows');

console.log('4. Setting password on surviving row to samy1212...');
const hash = await argon2.hash('samy1212', { type: argon2.argon2id });
await c.query('UPDATE users SET password_hash = $1, is_active = true WHERE id = $2', [hash, keep.id]);

console.log('5. Verifying:');
const v = await c.query("SELECT id, created_at FROM users WHERE email = 'benjambiaji@gmail.com'");
v.rows.forEach(r => console.log('  ', r.id, '|', r.created_at));

await c.end();
console.log('DONE');
