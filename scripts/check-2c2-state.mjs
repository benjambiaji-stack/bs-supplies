import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });
const client = new Client();
await client.connect();
try {
  const u = await client.query("SELECT id, email FROM users WHERE email = 'owner@verify-2c2.local'");
  if (u.rows.length === 0) { console.log('TEST USER NOT FOUND'); process.exit(1); }
  const userId = u.rows[0].id;
  console.log('=== user_sessions for this user ===');
  const s = await client.query(
    "SELECT id, revoked_at, revoked_reason, expires_at FROM user_sessions WHERE user_id = $1 ORDER BY created_at",
    [userId]
  );
  console.table(s.rows);
  console.log('=== login_history for this user ===');
  const h = await client.query(
    "SELECT id, success, failure_reason, created_at FROM login_history WHERE user_id = $1 ORDER BY created_at",
    [userId]
  );
  console.table(h.rows);
} finally {
  await client.end();
}