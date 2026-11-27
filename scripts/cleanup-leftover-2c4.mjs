import dotenv from 'dotenv';
dotenv.config({ path: 'apps/api/.env' });

const { query } = await import('../apps/api/src/config/db.js');
const { withTenantContext } = await import('../apps/api/src/config/tenant-db.js');
const pool = (await import('../apps/api/src/config/db.js')).default;

const name = 'Verify 2C4 T1';
const tenant = (await query('SELECT id FROM tenants WHERE name = $1', [name])).rows[0];
if (!tenant) {
  console.log('Nothing to clean (tenant not found)');
} else {
  const tid = tenant.id;
  await withTenantContext(tid, async (q) => {
    await q('DELETE FROM audit_logs WHERE tenant_id = $1', [tid]);
    await q('DELETE FROM login_history WHERE tenant_id = $1', [tid]);
    await q('DELETE FROM user_sessions WHERE tenant_id = $1', [tid]);
    await q('DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE tenant_id = $1)', [tid]);
    await q('DELETE FROM sales WHERE tenant_id = $1', [tid]);
    await q('DELETE FROM products WHERE tenant_id = $1', [tid]);
    await q('DELETE FROM users WHERE tenant_id = $1', [tid]);
  });
  await query('DELETE FROM tenants WHERE id = $1', [tid]);
  console.log('Leftover data cleaned');
}
await pool.end();
