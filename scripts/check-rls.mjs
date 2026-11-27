import 'dotenv/config';
import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });

const { query } = await import('../apps/api/src/config/db.js');
const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;

const EXPECTED_RLS = 11;
const EXPECTED_NON_RLS = 5;

function line(label, value) { console.log(`${label}: ${value}`); }

const rows = (await query(
  `SELECT c.relname,
          c.relrowsecurity AS rls,
          (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid)::int AS policies
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname`
)).rows;

const withRls = rows.filter(r => r.rls);
const withoutRls = rows.filter(r => !r.rls);
line('RLS enabled tables', withRls.length);
line('RLS disabled tables', withoutRls.length);
console.log('enabled: ', withRls.map(r => r.relname).join(', '));
console.log('disabled:', withoutRls.map(r => r.relname).join(', '));

// Cross-tenant read must be blocked by RLS. Seed two throwaway tenants.
import { randomUUID } from 'node:crypto';
const a = randomUUID(), b = randomUUID();
await query(
  `INSERT INTO tenants (id, name) VALUES ($1, $2), ($3, $4)`,
  [a, `rls-probe-a-${a.slice(0, 8)}`, b, `rls-probe-b-${b.slice(0, 8)}`]
);
let blocked = false, detail = '';
try {
  await withTenantContext(a, async (q) => {
    await q(
      `INSERT INTO products (tenant_id, name, sku, purchase_price, selling_price, stock_quantity)
       VALUES ($1, 'rls-probe', 'RLS-PROBE', 0.50, 1.00, 1)`,
      [a]
    );
  });
  const seen = await withTenantContext(b, async (q) => {
    const r = await q('SELECT id FROM products WHERE sku = $1', ['RLS-PROBE']);
    return r.rows.length;
  });
  blocked = seen === 0;
  detail = blocked ? 'tenant B cannot see tenant A rows' : `LEAK: tenant B saw ${seen} row(s)`;
} finally {
  await withTenantContext(a, async (q) => { await q('DELETE FROM products WHERE tenant_id = $1', [a]); });
  await query('DELETE FROM tenants WHERE id IN ($1, $2)', [a, b]);
}
line('RLS blocks cross-tenant reads', blocked);
console.log('  ->', detail);

const pass = withRls.length === EXPECTED_RLS && withoutRls.length === EXPECTED_NON_RLS && blocked === true;
line('CHECK-RLS PASS', pass);
await pool.end();
process.exit(pass ? 0 : 1);



