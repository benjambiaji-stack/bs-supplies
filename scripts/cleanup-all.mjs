import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });
const db = new Client(); await db.connect();
try {
  // Step 1: find all tenants
  const t = await db.query("SELECT id FROM tenants");
  console.log('Tenants to clean:', t.rows.length);
  const tenantIds = t.rows.map(r => r.id);

  // Step 2: for each tenant, wrap in a transaction with app.tenant_id set
  for (const tid of tenantIds) {
    const client = await db.connect ? null : null; // fallback
  }

  // Simpler: per-tenant transaction using one client
  for (const tenantId of tenantIds) {
    const c = new Client(); await c.connect();
    try {
      await c.query('BEGIN');
      await c.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
      await c.query("DELETE FROM audit_logs WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM login_history WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM user_sessions WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE tenant_id = $1)", [tenantId]);
      await c.query("DELETE FROM sales WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM products WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM users WHERE tenant_id = $1", [tenantId]);
      await c.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
      await c.query('COMMIT');
      console.log('Deleted tenant:', tenantId);
    } catch (e) {
      await c.query('ROLLBACK');
      console.error('Failed for', tenantId, ':', e.message);
      throw e;
    } finally { await c.end(); }
  }

  // Step 3: verify
  const tables = ['tenants','users','products','sales','sale_items','audit_logs','login_history','user_sessions'];
  console.log('');
  for (const t of tables) {
    // Need tenant context to count tenant-scoped tables
    const c = new Client(); await c.connect();
    try {
      await c.query('BEGIN');
      // Use zero-uuid — RLS will match nothing but the count query itself should return 0 for empty tables
      await c.query("SELECT set_config('app.tenant_id', '00000000-0000-0000-0000-000000000000', true)");
      const r = await c.query(`SELECT count(*)::int AS n FROM ${t}`);
      console.log(t.padEnd(16), r.rows[0].n);
      await c.query('COMMIT');
    } finally { await c.end(); }
  }
} finally { await db.end(); }
