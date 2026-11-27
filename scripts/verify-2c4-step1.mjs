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
const email = `owner-${Date.now()}@v2c4.local`;
const password = 'testpass1234';
const sku = `TEST-${Date.now()}`;

try {
  console.log('=== Setup ===');
  const t = await db.query("INSERT INTO tenants (name) VALUES ('Verify 2C4 T1') RETURNING id");
  tenantId = t.rows[0].id;
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  await db.query(
    `INSERT INTO users (tenant_id, email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1, $2, $3, 'O', 'T', 'owner', true)`,
    [tenantId, email, hash]
  );
  console.log('Tenant:', tenantId);

  console.log('');
  console.log('=== T1: Login ===');
  const login = await fetchJson('/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId, email, password }),
  });
  if (login.status !== 200) { console.log('FAIL login', login.body); process.exit(1); }
  const token = login.body.data.token;
  console.log('Login 200');

  console.log('');
  console.log('=== T2: Product create ===');
  const p = await fetchJson('/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      sku, name: 'Test Product 2C4', description: 'created by verify-2c4-step1',
      purchasePrice: 100, sellingPrice: 150, stockQuantity: 5,
    }),
  });
  console.log('Status:', p.status);
  if (p.status !== 201) { console.log('FAIL', JSON.stringify(p.body, null, 2)); process.exit(1); }
  const productId = p.body.data.id;
  console.log('Product id:', productId);

  console.log('');
  console.log('=== T3: Product GET ===');
  const list = await fetchJson('/products', { headers: { Authorization: `Bearer ${token}` } });
  console.log('Status:', list.status, 'Count:', list.body.data?.length);

  console.log('');
  console.log('=== T4: Sale create ===');
  const s = await fetchJson('/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ items: [{ productId, quantity: 1 }], paymentMethod: 'cash' }),
  });
  console.log('Status:', s.status);
  if (s.status !== 201) { console.log('FAIL', JSON.stringify(s.body, null, 2)); process.exit(1); }

  console.log('');
  console.log('=== T5: Report summary ===');
  const r = await fetchJson('/reports/summary', { headers: { Authorization: `Bearer ${token}` } });
  console.log('Status:', r.status, 'Data:', JSON.stringify(r.body.data));

  console.log('');
  console.log('=== T6: Audit logs endpoint ===');
  const a = await fetchJson('/audit-logs?limit=10', { headers: { Authorization: `Bearer ${token}` } });
  console.log('Status:', a.status, 'Rows:', a.body.data?.length);

  console.log('');
  console.log('=== CLEANUP ===');
  const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
  await withTenantContext(tenantId, async (q) => {
    await q('DELETE FROM audit_logs WHERE tenant_id = $1', [tenantId]);
    await q('DELETE FROM login_history WHERE tenant_id = $1', [tenantId]);
    await q('DELETE FROM user_sessions WHERE tenant_id = $1', [tenantId]);
    await q('DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE tenant_id = $1)', [tenantId]);
    await q('DELETE FROM sales WHERE tenant_id = $1', [tenantId]);
    await q('DELETE FROM products WHERE tenant_id = $1', [tenantId]);
    await q('DELETE FROM users WHERE tenant_id = $1', [tenantId]);
  });
  await db.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
  console.log('Cleaned');

  console.log('');
  console.log('STEP 1 PASS: true');
} finally { await db.end(); }


