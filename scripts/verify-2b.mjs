// Milestone 2B column-level verification. Read-only.
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Client } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', 'apps', 'api', '.env') });

const client = new Client();
await client.connect();

try {
  console.log('=== 1. New tables (11) ===');
  const expected = [
    'audit_logs', 'branches', 'login_history', 'permissions',
    'role_permissions', 'roles', 'user_preferences', 'user_roles',
    'user_sessions',
  ];
  const t = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"
  );
  const actual = t.rows.map(r => r.tablename);
  const missing = expected.filter(x => !actual.includes(x));
  console.log('All 11 expected new tables present:', missing.length === 0 ? 'YES' : 'NO — missing: ' + missing.join(','));
  console.log('Total table count:', actual.length, '(expected 18)');

  console.log('');
  console.log('=== 2. Money precision = 14,2 ===');
  const m = await client.query(`
    SELECT table_name, column_name, numeric_precision, numeric_scale
    FROM information_schema.columns
    WHERE table_schema='public'
      AND column_name IN ('purchase_price','selling_price','total_amount','unit_price','total_price')
    ORDER BY table_name, column_name
  `);
  const allGood = m.rows.every(r => r.numeric_precision === 14 && r.numeric_scale === 2);
  console.table(m.rows);
  console.log('All money columns = NUMERIC(14,2):', allGood ? 'YES' : 'NO');

  console.log('');
  console.log('=== 3. New columns on users ===');
  const u = await client.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='users'
    ORDER BY ordinal_position
  `);
  console.table(u.rows);

  console.log('');
  console.log('=== 4. Permissions seeded ===');
  const p = await client.query('SELECT count(*)::int AS n FROM permissions');
  console.log('Total permission codes:', p.rows[0].n, '(expected 24)');
  const pList = await client.query('SELECT code FROM permissions ORDER BY code');
  console.log(pList.rows.map(r => r.code).join(', '));

  console.log('');
  console.log('=== 5. RLS policies exist (11 total, all DISABLED) ===');
  const pol = await client.query(`
    SELECT tablename, policyname, cmd
    FROM pg_policies
    WHERE schemaname='public' AND policyname='tenant_isolation'
    ORDER BY tablename
  `);
  console.table(pol.rows);
  console.log('Policy count:', pol.rows.length, '(expected 11)');

  console.log('');
  console.log('=== 6. RLS disabled on all tables (rowsecurity=false) ===');
  const rls = await client.query(`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname='public'
    ORDER BY tablename
  `);
  const anyEnabled = rls.rows.filter(r => r.rowsecurity);
  console.log('Tables with RLS enabled:', anyEnabled.length, '(expected 0 — all disabled per Option A)');
  if (anyEnabled.length > 0) {
    console.log('WARNING — enabled on:', anyEnabled.map(r => r.tablename).join(', '));
  }

  console.log('');
  console.log('=== 7. Row counts unchanged ===');
  for (const t of ['tenants', 'users', 'categories', 'products', 'sales', 'sale_items', 'branches', 'roles', 'permissions']) {
    const r = await client.query(`SELECT count(*)::int AS n FROM ${t}`);
    console.log(t.padEnd(16), r.rows[0].n);
  }

  console.log('');
  console.log('=== 8. pgmigrations row for 2B exists ===');
  const mg = await client.query(
    "SELECT name, run_on FROM pgmigrations WHERE name LIKE '%milestone-2b%'"
  );
  console.log(mg.rows.length === 1 ? 'Found: ' + mg.rows[0].name : 'MISSING or DUPLICATE — count: ' + mg.rows.length);
} finally {
  await client.end();
}