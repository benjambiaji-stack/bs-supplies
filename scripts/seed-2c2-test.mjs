import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import argon2 from 'argon2';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });

const client = new Client();
await client.connect();

try {
  // Clean any previous test tenants/users by our marker name
  await client.query("DELETE FROM login_history WHERE email_attempted LIKE '%@verify-2c2.local'");
  await client.query("DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@verify-2c2.local')");
  await client.query("DELETE FROM users WHERE email LIKE '%@verify-2c2.local'");
  await client.query("DELETE FROM tenants WHERE name = 'Verify 2C2 Tenant'");

  // Create test tenant
  const tenantRes = await client.query(
    "INSERT INTO tenants (name) VALUES ('Verify 2C2 Tenant') RETURNING id"
  );
  const tenantId = tenantRes.rows[0].id;

  // Create test user with hashed password
  const passwordHash = await argon2.hash('testpass1234', { type: argon2.argon2id });
  const userRes = await client.query(
    `INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1, 'owner@verify-2c2.local', $2, 'Test', 'Owner', 'owner', true)
     RETURNING id`,
    [tenantId, passwordHash]
  );
  const userId = userRes.rows[0].id;

  console.log('=== Seed complete ===');
  console.log('TENANT_ID=' + tenantId);
  console.log('USER_ID=' + userId);
  console.log('EMAIL=owner@verify-2c2.local');
  console.log('PASSWORD=testpass1234');
  console.log('ROLE=owner');
} finally {
  await client.end();
}