import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });
const client = new Client();
await client.connect();
try {
  await client.query("DELETE FROM login_history WHERE email_attempted LIKE '%@verify-2c2.local'");
  await client.query("DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@verify-2c2.local')");
  await client.query("DELETE FROM users WHERE email LIKE '%@verify-2c2.local'");
  await client.query("DELETE FROM tenants WHERE name = 'Verify 2C2 Tenant'");
  console.log('Test data cleaned up');
} finally {
  await client.end();
}