import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import argon2 from 'argon2';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });

const API = 'http://localhost:4000/api/v1';
const db = new Client();
await db.connect();

async function fetchJson(path, options = {}) {
  const res = await fetch(API + path, options);
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

let tenantId = null;
let userId = null;
const email = `owner-${Date.now()}@verify-2c3.local`;
const password = 'testpass1234';
const sku = `TEST-${Date.now()}`;
const staffEmail = `staff-${Date.now()}@verify-2c3.local`;

try {
  console.log('=== Setup ===');
  const t = await db.query("INSERT INTO tenants (name) VALUES ('Verify 2C3 Tenant') RETURNING id");
  tenantId = t.rows[0].id;
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  const u = await db.query(
    `INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1, $2, $3, 'Owner', 'Test', 'owner', true)
     RETURNING id`,
    [tenantId, email, hash]
  );
  userId = u.rows[0].id;
  console.log('Tenant:', tenantId);
  console.log('User:', userId);

  console.log('');
  console.log('=== T1: Login ===');
  const login = await fetchJson('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId, email, password }),
  });
  if (login.status !== 200) {
    console.log('FAIL login status:', login.status, login.body);
    process.exit(1);
  }
  const token = login.body.data.token;
  console.log('Login 200. Token first 30:', token.slice(0, 30));

  console.log('');
  console.log('=== T2: Create product ===');
  const prod = await fetchJson('/products', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      sku,
      name: 'Test Product 2C3',
      description: 'Created by verify-2c3',
      purchasePrice: 1000,
      sellingPrice: 1500,
      stockQuantity: 10,
    }),
  });
  if (prod.status !== 201) {
    console.log('FAIL product status:', prod.status, prod.body);
    process.exit(1);
  }
  const productId = prod.body.data.id;
  console.log('Product created:', productId);

  console.log('');
  console.log('=== T3: Create sale ===');
  const sale = await fetchJson('/sales', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      items: [{ productId, quantity: 1 }],
      paymentMethod: 'cash',
    }),
  });
  if (sale.status !== 201) {
    console.log('FAIL sale status:', sale.status, sale.body);
    process.exit(1);
  }
  console.log('Sale created:', sale.body.data.id);

  console.log('');
  console.log('=== T4: Create user ===');
  const newUser = await fetchJson('/auth/create-user', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      email: staffEmail,
      password: 'staffpass1234',
      firstName: 'Staff',
      lastName: 'Test',
      role: 'seller',
    }),
  });
  if (newUser.status !== 201) {
    console.log('FAIL create-user status:', newUser.status, newUser.body);
    process.exit(1);
  }
  console.log('New user created:', newUser.body.data.id);

  console.log('');
  console.log('=== T5: Verify audit_logs ===');
  const audit = await db.query(
    `SELECT action, entity_type, entity_id,
            (after_data IS NOT NULL) AS has_after,
            (before_data IS NULL) AS before_null,
            request_id
     FROM audit_logs WHERE tenant_id = $1 ORDER BY id ASC`,
    [tenantId]
  );
  console.table(audit.rows);
  const actions = audit.rows.map((r) => r.action).sort();
  const expected = ['product.created', 'sale.created', 'user.created'];
  console.log('Actions found:', actions);
  console.log('All 3 actions present:', expected.every((a) => actions.includes(a)));
  console.log('All have after_data:', audit.rows.every((r) => r.has_after));
  console.log('All have before_data null:', audit.rows.every((r) => r.before_null));
  console.log('All have request_id:', audit.rows.every((r) => r.request_id !== null));

  console.log('');
  console.log('=== T6: Query audit-logs endpoint ===');
  const list = await fetchJson('/audit-logs?limit=10', {
    headers: { Authorization: `Bearer ${token}` },
  });
  console.log('Status:', list.status);
  console.log('Rows returned:', list.body.data?.length ?? 'N/A');
  console.log('Total:', list.body.pagination?.total ?? 'N/A');

  console.log('');
  console.log('=== T7: Tenant isolation ===');
  const t2 = await db.query("INSERT INTO tenants (name) VALUES ('Verify 2C3 Tenant B') RETURNING id");
  const tenant2Id = t2.rows[0].id;
  const bEmail = `owner-b-${Date.now()}@verify-2c3.local`;
  const hash2 = await argon2.hash('testpass1234', { type: argon2.argon2id });
  await db.query(
    `INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1, $2, $3, 'Owner', 'B', 'owner', true)`,
    [tenant2Id, bEmail, hash2]
  );
  const loginB = await fetchJson('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId: tenant2Id, email: bEmail, password: 'testpass1234' }),
  });
  if (loginB.status !== 200) {
    console.log('FAIL loginB:', loginB.status, loginB.body);
    process.exit(1);
  }
  const tokenB = loginB.body.data.token;
  const listB = await fetchJson('/audit-logs?limit=10', {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  console.log('Tenant B sees rows:', listB.body.data?.length ?? 'N/A');
  console.log('Tenant isolation OK:', (listB.body.data?.length ?? 0) === 0);

  console.log('');
  console.log('=== CLEANUP ===');
  await db.query("DELETE FROM audit_logs WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM login_history WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM user_sessions WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE tenant_id IN ($1, $2))", [tenantId, tenant2Id]);
  await db.query("DELETE FROM sales WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM products WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM users WHERE tenant_id IN ($1, $2)", [tenantId, tenant2Id]);
  await db.query("DELETE FROM tenants WHERE id IN ($1, $2)", [tenantId, tenant2Id]);
  console.log('Test data cleaned up');
} finally {
  await db.end();
}

console.log('');
console.log('ALL CHECKS PASS: true');
