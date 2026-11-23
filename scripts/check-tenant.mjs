import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });

const targetTenantId = process.argv[2];

const c = new Client();
await c.connect();
try {
  const t = await c.query("SELECT id, name FROM tenants WHERE id = $1", [targetTenantId]);
  console.log('Tenant:', t.rows[0] || 'NOT FOUND');

  const u = await c.query("SELECT id, email, role FROM users WHERE email = $1", ['owner@verify-2c2.local']);
  console.log('User:', u.rows[0] || 'NOT FOUND');
} finally {
  await c.end();
}